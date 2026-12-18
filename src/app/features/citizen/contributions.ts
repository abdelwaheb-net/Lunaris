import { Injectable, InjectionToken, computed, signal } from '@angular/core';
import { record, save, stored } from '../../core/remote';
import { exportJson } from '../../core/research-state';
import { objects } from '../deep-space/objects';
import { surveyImage } from '../deep-space/catalog';

export const morphologies=['Spirale visible','Aspect lisse','Vue par la tranche','Irrégulière','Indéterminée'];
export const galaxies=objects.filter(o=>o.type==='Galaxie');
export interface Classification {
  id:string;target:string;image:string;viewed:number;submitted:number;author:string;
  method:'visual-dss2-v1';label:string;note:string;
}
export interface Review {
  classificationId:string;decision:'accepted'|'rejected';reviewer:string;at:number;justification:string;
}
export interface ReviewGateway {
  submit(value:Classification,signal:AbortSignal):Promise<{id:string}>;
  results(id:string,signal:AbortSignal):Promise<Review[]>;
}
export const REVIEWS=new InjectionToken<ReviewGateway>('Scientific review API');
function valid(v:unknown):v is Classification{
  if(!record(v)||v['method']!=='visual-dss2-v1')return false;
  const galaxy=galaxies.find(o=>o.name===v['target']);
  const bounded=(k:string,n:number)=>typeof v[k]==='string'&&v[k].length<=n;
  return !!galaxy&&[.1,.5,1,3].some(f=>v['image']===surveyImage(galaxy,f))
    &&bounded('author',50)&&bounded('note',1200)&&bounded('id',100)&&typeof v['label']==='string'&&morphologies.includes(v['label'])
    &&typeof v['viewed']==='number'&&typeof v['submitted']==='number'&&v['viewed']>0&&v['viewed']<=v['submitted']&&v['submitted']<8640000000000000;
}
function rows(value:unknown):Classification[]{return Array.isArray(value)?value.filter(valid):[];}

@Injectable()
export class Contributions{
  readonly local=signal(rows(stored('classifications')));
  readonly partner=signal<Classification[]>([]);
  readonly status=signal('');
  readonly selected=signal(galaxies.find(g=>g.name==='M 51')!);
  readonly image=signal('');
  private viewed=0;
  readonly summary=computed(()=>{
    const sample=[...this.local(),...this.partner()].filter(x=>x.image===this.image());
    return morphologies.map(label=>({label,count:sample.filter(x=>x.label===label).length}));
  });
  ready(url:string){
    this.image.set(url);
    this.viewed=Date.now();
  }
  classify(label:string,note:string,author:string){
    const item:Classification={id:crypto.getRandomValues(new Uint32Array(4)).join('-'),method:'visual-dss2-v1',
      submitted:Date.now(),viewed:this.viewed,target:this.selected().name,image:this.image(),
      note:note.trim(),label,author:author.trim()||'Anonyme'};
    if(!valid(item)||!note.trim()){this.status.set('Vérifiez la disponibilité de l’image et votre justification.');return;}
    this.local.update(list=>[item,...list]);
    this.status.set(save('classifications',this.local())?'Avis enregistré sur cet appareil.':'Stockage temporaire, export recommandé.');
  }
  download(){
    exportJson('lunaris-classifications',{version:1,source:'CDS/P/DSS2/color',status:'unverified',entries:this.local()});
  }
  async compare(file:File|null|undefined){
    if(!file)return;
    try{
      if(file.size>2*1024*1024)throw new Error();
      const payload:unknown=JSON.parse(await file.text());
      if(!record(payload)||payload['version']!==1||!Array.isArray(payload['entries']))throw new Error();
      const incoming=rows(payload['entries']);
      if(!incoming.length||incoming.length!==payload['entries'].length)throw new Error();
      const unique=new Map(incoming.map(x=>[x.id,x]));
      for(const own of this.local())unique.delete(own.id);
      this.partner.set([...unique.values()]);
      this.status.set(unique.size+' avis externes distincts en mémoire. Aucune validation importée.');
    }catch{this.partner.set([]);this.status.set('Export incompatible, vide ou supérieur à 2 Mio.');}
  }
}

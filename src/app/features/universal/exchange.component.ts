import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { config } from '../../core/config';
import { DocumentInfo } from '../../core/workspace';
import { exportJson } from '../../core/research-state';
import { Model, models } from '../cosmic/registry';
import { ReportHandoff } from '../investigation/handoff';
import { Records, category } from './records';

const stages=['Hypothèse','Prépublication','Résultat préliminaire','Résultat reproduit','Résultat évalué','Résultat confirmé selon les critères documentés'];
interface Release{
  author:string;type:string;abstract:string;protocol:string;source?:string;model?:Model;
  stage:number;actor:string;comment:string;evidence:string;
}
interface Entry{doc:DocumentInfo;data:Release}
@Component({
  imports:[RouterLink],templateUrl:'./exchange.component.html',styleUrl:'./universal.css'
})
export class ExchangeComponent{
  readonly store=inject(Records);readonly stages=stages;readonly models=models;
  private readonly handoff=inject(ReportHandoff);private readonly router=inject(Router);
  readonly federation=config.federation;
  readonly sources=computed(()=>this.store.space.documents().filter(d=>!['release','snapshot','incident'].includes(category(d)??'')));
  readonly versions=computed(()=>this.store.rows().filter(d=>category(d)==='release'));
  readonly left=signal<Entry|null>(null);readonly right=signal<Entry|null>(null);
  readonly selected=computed(()=>[this.left(),this.right()].filter((e):e is Entry=>!!e&&e.doc.project===this.store.space.active()?.id));
  readonly current=computed(()=>this.selected().find(e=>e===this.left()&&this.store.latest().some(d=>d.id===e.doc.id)));
  private sequence=[0,0];
  constructor(){
    const id=inject(ActivatedRoute).snapshot.queryParamMap.get('version');
    if(id)void this.store.space.ready.then(()=>{
      const doc=this.versions().find(d=>d.id===id);
      if(doc)void this.open(doc,0);
    });
  }
  async open(doc:DocumentInfo,index:number){
    const seq=++this.sequence[index];
    try{
      const data=await this.store.read<Release>(doc,'release');
      if(!data||!stages[data.stage]||!data.protocol)throw new Error();
      if(this.sequence[index]===seq)(index?this.right:this.left).set({doc,data});
    }catch{this.store.notice.set('Version inaccessible.');}
  }
  date(at:number){return new Date(at).toLocaleString('fr-FR');}
  source(id?:string){return this.sources().find(d=>d.id===id);}
  route(d:DocumentInfo){
    if(d.method.startsWith('investigation-1 · '))return '/investigation';
    switch(category(d)){
      case 'mission':return '/itineraires';
      case 'resource':return '/ressources';
      case 'world':return '/civilisations';
      default:return '/projets';
    }
  }
  async create(title:string,author:string,type:string,source:string,modelId:string,abstract:string,protocol:string,limits:string){
    const original=this.source(source),model=models.find(m=>m.id===modelId);
    if(![title,author,abstract,protocol,limits].every(x=>x.trim())||source&&!original||
      type==='Modèle'&&!model||type==='Simulation'&&original?.kind!=='Simulation'||type==='Jeu de données'&&original?.kind!=='Données'){
      this.store.notice.set('Complétez les champs. Pour un modèle, une simulation ou des données, sélectionnez la ressource du type correspondant.');return;
    }
    const data:Release={type,author:author.trim(),abstract,protocol,source:original?.id,model,stage:0,actor:author.trim(),comment:'Dépôt initial',evidence:''};
    const doc=await this.store.write({kind:'release',status:stages[0],links:original?[{target:original.id,relation:'documente'}]:[],title,summary:stages[0]+' · '+abstract,limits,data,
      citations:[...(original?.citations??[]),...(model?.references??[]).map(url=>({url,name:model?.name??'Modèle'}))]});
    if(doc)await this.open(doc,0);
  }
  async review(entry:Entry,actor:string,comment:string,stage:number,evidence:string){
    const prev=entry.data,changed=stage!==prev.stage;
    if(this.current()!==entry||!actor.trim()||!comment.trim()||!stages[stage]||stage>prev.stage+1){
      this.store.notice.set('Identifiez le contributeur et motivez la décision. Avancez d’un seul statut à la fois.');return;
    }
    let url='';
    if(changed&&stage>=3){
      try{
        const ref=new URL(evidence);
        if(ref.protocol!=='https:'||ref.username||ref.password||actor.trim().toLowerCase()===prev.author.toLowerCase())throw new Error();
        url=ref.href;
      }catch{this.store.notice.set('Un tiers déclaré et une preuve HTTPS sans identifiants sont requis pour ce statut.');return;}
    }
    if(changed&&!window.confirm('Enregistrer la décision humaine « '+stages[stage]+' » pour '+entry.doc.title+' ?'))return;
    const data:Release={...prev,stage,actor:actor.trim(),comment:comment.trim(),evidence:changed?url:prev.evidence};
    const doc=await this.store.write({kind:'release',status:stages[stage],links:entry.doc.links,title:entry.doc.title,summary:stages[stage]+' · '+data.abstract,
      parent:entry.doc.id,limits:entry.doc.limits,data,citations:[...entry.doc.citations,...(url?[{url,name:stages[stage]}]:[])]});
    if(doc)await this.open(doc,0);
  }
  share(e:Entry){
    if(!this.federation||!this.selected().includes(e))return;
    this.handoff.prepare(e.doc.title,['Statut déclaré · '+stages[e.data.stage],e.data.abstract,'Limites · '+e.doc.limits],e.doc.project);
    void this.router.navigate(['/federation']);
  }
  async download(e:Entry){
    const original=this.source(e.data.source);
    if(!this.selected().includes(e)||!window.confirm('Exporter localement les informations du dépôt, les identités déclarées et le contenu structuré de la source choisie ? Les fichiers joints restent séparés.'))return;
    try{
      const data=original?(await this.store.space.content(original)).data:undefined;
      if(!this.selected().includes(e))return;
      exportJson('lunaris-depot-v'+e.doc.version,{schema:'lunaris-exchange-1',...e,source:original,content:data});
      this.store.audit.log('Dépôts','Export local · '+e.doc.id);
    }catch{this.store.notice.set('Export impossible. Vérifiez la disponibilité de la source.');}
  }
}

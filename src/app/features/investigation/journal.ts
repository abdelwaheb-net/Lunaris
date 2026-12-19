import { Injectable, computed, inject, signal } from '@angular/core';
import { DocumentInfo, Workspace, identifier } from '../../core/workspace';
import { Provenance } from '../../core/provenance';
import { exportJson } from '../../core/research-state';
import { constants, lookup, recipe } from '../cosmic/registry';
import { algorithm, validate } from './protocol';
import { Study } from './study';
import { planFor, synthesis } from './director';

const prefix='investigation-1 · ';
export function packageStudy(s:Study){
  return {software:'Lunaris 10.0',algorithm,constants,study:s,plan:planFor(s),summary:synthesis(s),
    limits:'Dossier local. Identités déclaratives. Résultats dépendants des modèles et de la grille.'};
}
@Injectable({providedIn:'root'})
export class Journal{
  readonly space=inject(Workspace);
  readonly audit=inject(Provenance);
  readonly busy=signal(false);readonly message=signal('');
  private readonly opened=signal<Study|null>(null);
  readonly study=computed(()=>{
    const s=this.opened();
    return s?.project===this.space.active()?.id?s:null;
  });
  readonly records=computed(()=>this.space.documents().filter(d=>d.method.startsWith(prefix)));
  readonly latest=computed(()=>{
    const map=new Map<string,DocumentInfo>();
    for(const doc of this.records())if(!map.has(doc.method))map.set(doc.method,doc);
    return [...map.values()];
  });
  readonly versions=computed(()=>this.records().filter(d=>d.method===prefix+this.study()?.id));
  readonly head=signal('');
  readonly history=computed(()=>!!this.study()&&this.head()!==this.versions()[0]?.id);
  readonly locked=computed(()=>this.busy()||this.history());
  async open(doc:DocumentInfo){
    if(this.busy()||!doc||!this.records().some(d=>d.id===doc.id))return;
    this.busy.set(true);
    try{
      const {data}=await this.space.content(doc);
      const pack=data as ReturnType<typeof packageStudy>,s=pack.study;
      if(pack.algorithm!==algorithm||s.schema!=='investigation-1'||doc.method!==prefix+s.id||s.project!==doc.project||
        s.project!==this.space.active()?.id||validate(s.protocol)||recipe(s.protocol.spec).model!==s.model.id||
        lookup(s.model.id)?.version!==s.model.version)throw new Error();
      this.opened.set(s);this.head.set(doc.id);
      this.message.set(s.pending?'Interruption détectée. Vérifiez le protocole puis relancez le calcul.':'Version chargée.');
    }catch{this.message.set('Version ou projet incompatible. Consultez le document original dans Projets.');}
    finally{this.busy.set(false);}
  }
  async commit(next:Study,action:string,by=next.author,fresh=false):Promise<boolean>{
    if(this.busy()||next.project!==this.space.active()?.id||!fresh&&(this.history()||next.id!==this.study()?.id||next.revision!==this.study()?.revision)){
      this.message.set('Le dossier a changé. Rouvrez sa dernière version.');return false;
    }
    this.busy.set(true);
    const at=Date.now(),s:Study={...next,revision:next.revision+1,log:[{at,by,text:action},...next.log]};
    try{
      const doc=await this.space.append({kind:'Rapport',title:s.question,summary:action,method:prefix+s.id,
        limits:s.model.limits,citations:[...s.model.references.map(url=>({name:s.model.name,url})),...s.articles.map(a=>({name:a.title,url:a.url}))],
        data:packageStudy(s),parent:fresh?undefined:this.head()},s.project);
      this.opened.set(s);this.head.set(doc.id);
      this.audit.log('Investigation',s.id+' · '+action);
      this.message.set('Version '+doc.version+' enregistrée dans le projet.');return true;
    }catch{this.message.set('Écriture impossible. Vérifiez le stockage du navigateur. La version précédente est conservée.');return false;}
    finally{this.busy.set(false);}
  }
  async branch(s:Study){
    const id=identifier();
    await this.commit({...s,id,revision:0,pending:undefined,failure:undefined,report:undefined,approved:undefined,decisions:[],result:undefined,agents:[],
      question:s.question},'Branche du dossier '+s.id+' · '+this.head(),s.author,true);
  }
  async report(s:Study){
    if(!s.result)return;
    const lines=synthesis(s),at=Date.now();
    const trace=this.audit.capture({domain:'Investigation',title:s.question,revision:algorithm,method:s.model.formula,
      inputs:{version:this.head(),result:s.result.trace,measures:s.data?.digest},parameters:s.protocol,
      sources:[...s.model.references,...s.articles.map(a=>a.url)],steps:s.log.map(e=>e.text).reverse(),result:lines,limits:s.model.limits});
    await this.commit({...s,report:{at,lines,trace}},'Rapport généré · '+trace);
  }
  export(s:Study){exportJson('lunaris-investigation-'+s.id+'-v'+s.revision,packageStudy(s));}
}

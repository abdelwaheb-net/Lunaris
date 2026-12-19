import { Injectable, computed, inject, signal } from '@angular/core';
import { DocumentInfo, DocumentInput, Workspace } from '../../core/workspace';
import { Provenance } from '../../core/provenance';
import { exportJson } from '../../core/research-state';

export const kinds={world:'Société fictive',mission:'Mission simulée',resource:'Bilan de ressources',snapshot:'État du jumeau',
  release:'Dépôt scientifique',incident:'Incident',analysis:'Revue coordonnée'} as const;
export type Kind=keyof typeof kinds;
export const method=(kind:Kind)=>'lunaris-10/'+kind+'-1';
export function category(d:DocumentInfo){return (Object.keys(kinds) as Kind[]).find(k=>method(k)===d.method);}
export function heads(rows:DocumentInfo[]){
  const parents=new Set(rows.map(d=>d.parent));
  return rows.filter(d=>!parents.has(d.id));
}
export type RecordInput=Pick<DocumentInput,'title'|'summary'|'limits'|'citations'|'parent'|'status'|'links'> & {kind:Kind;data:unknown};
@Injectable({providedIn:'root'})
export class Records{
  readonly space=inject(Workspace);
  readonly audit=inject(Provenance);
  readonly busy=signal(false);readonly notice=signal('');
  readonly rows=computed(()=>this.space.documents().filter(d=>category(d)));
  readonly latest=computed(()=>heads(this.rows()));
  readonly missions=computed(()=>this.latest().filter(d=>category(d)==='mission'));
  readonly incidents=computed(()=>this.latest().filter(d=>category(d)==='incident'&&d.status!=='Résolu'));
  async write(input:RecordInput){
    const project=this.space.active()?.id;
    if(!project||!input.title.trim()){this.notice.set('Choisissez un projet et un titre avant de conserver ce travail.');return;}
    if(this.busy())return;
    const {kind,data,...meta}=input;
    if(meta.links?.some(link=>!this.space.documents().some(d=>d.id===link.target))){
      this.notice.set('Une version liée est absente du projet actif.');return;
    }
    if(meta.parent&&!this.latest().some(d=>d.id===meta.parent&&category(d)===kind)){
      this.notice.set('Cette version a changé. Reprenez la dernière révision.');return;
    }
    this.busy.set(true);
    try{
      const doc=await this.space.append({...meta,method:method(kind),kind:kind==='incident'?'Note':kind==='release'?'Contribution':
        kind==='analysis'||kind==='snapshot'?'Analyse':'Simulation',data:{schema:method(kind),software:'Lunaris 10.0',data}},project);
      this.audit.log(kinds[kind],'Version '+doc.version+' · '+doc.id);
      this.notice.set('Version '+doc.version+' conservée dans le projet.');return doc;
    }catch{this.notice.set('Écriture impossible. Vérifiez le stockage du projet.');return;}
    finally{this.busy.set(false);}
  }
  async read<T>(doc:DocumentInfo,kind:Kind){
    const raw=(await this.space.content(doc)).data as {schema:string;data:T};
    if(!raw||raw.schema!==method(kind)||doc.project!==this.space.active()?.id||category(doc)!==kind)throw new Error();
    return raw.data;
  }
  download(input:RecordInput){
    exportJson('lunaris-'+input.kind,{...input,schema:method(input.kind),software:'Lunaris 10.0',at:Date.now()});
    this.audit.log(kinds[input.kind],'Export local');
  }
}

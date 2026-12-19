import { Injectable, computed, signal } from '@angular/core';
import { record, save, stored } from './remote';
import type { Citation } from './science-data';

export type ResourceKind='Discussion'|'Note'|'Référence'|'Données'|'Analyse'|'Rapport'|'Contribution'|'Simulation'|'Campagne';
export interface Project {id:string;name:string;objective:string;created:number}
export interface DocumentInput {
  title:string;kind:ResourceKind;summary:string;method:string;limits:string;citations:Citation[];
  data?:unknown;files?:File[];parent?:string;
  status?:string;links?:{target:string;relation:string}[];
}
export interface Attachment {name:string;bytes:number;sha256:string}
export interface DocumentInfo extends Omit<DocumentInput,'data'|'files'>{
  id:string;project:string;created:number;version:number;attachments:Attachment[];
}
interface Body {id:string;data:unknown;files:File[]}
export const identifier=()=>crypto.getRandomValues(new Uint32Array(4)).join('-');
export async function checksum(file:Blob){
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
function project(value:unknown):value is Project{
  return record(value)&&typeof value['name']==='string'&&typeof value['objective']==='string'&&typeof value['id']==='string'&&typeof value['created']==='number';
}
function projects(){
  const all=stored('projects5');
  return Array.isArray(all)?all.filter(project):[];
}
function read<T>(req:IDBRequest<T>):Promise<T>{
  return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
}

// Keep the index separate from binary files so a dashboard never reads image data.
@Injectable({providedIn:'root'})
export class Workspace {
  readonly projects=signal<Project[]>(projects());
  readonly activeId=signal(String(stored('project5')??''));
  readonly active=computed<Project|undefined>(()=>this.projects().find(p=>p.id===this.activeId())??this.projects()[0]);
  private readonly index=signal<DocumentInfo[]>([]);
  readonly documents=computed(()=>this.index().filter(d=>d.project===this.active()?.id).sort((a,b)=>b.created-a.created));
  readonly issue=signal('');
  private db?:IDBDatabase;
  readonly ready=this.open();
  private async open(){
    try{
      const req=indexedDB.open('lunaris.research',1);
      req.onupgradeneeded=()=>{
        req.result.createObjectStore('index',{keyPath:'id'});
        req.result.createObjectStore('content',{keyPath:'id'});
      };
      req.onblocked=()=>this.issue.set('Accès bloqué par un autre onglet.');
      this.db=await read(req);
      this.db.onversionchange=()=>this.db?.close();
      const values:DocumentInfo[]=await read(this.db.transaction('index').objectStore('index').getAll());
      this.index.set(values);
    }catch{this.issue.set('IndexedDB indisponible. Utilisez les exports directs.');}
  }
  select(id:string){
    if(this.projects().some(p=>p.id===id)){this.activeId.set(id);save('project5',id);}
  }
  create(title:string,objective:string){
    if(!title.trim())return false;
    const value={id:identifier(),name:title.trim().slice(0,100),objective:objective.trim().slice(0,1200),created:Date.now()};
    const next=[value,...this.projects()];
    if(!save('projects5',next)){this.issue.set('Création impossible. Stockage local indisponible.');return false;}
    this.projects.set(next);this.select(value.id);return true;
  }
  async append(input:DocumentInput,projectId=this.active()?.id){
    const {data,files=[],...meta}=input;
    if(!projectId||!meta.title.trim()||!this.projects().some(p=>p.id===projectId))throw new Error('Choisissez un projet et un titre.');
    if(files.reduce((sum,f)=>sum+f.size,0)>96*1024*1024)throw new Error('Limite de 96 Mio par ressource.');
    await this.ready;
    if(!this.db)throw new Error('Stockage de projet indisponible.');
    const parent=this.index().find(d=>d.id===meta.parent&&d.project===projectId);
    if(meta.parent&&!parent)throw new Error('Version précédente introuvable.');
    const attachments:Attachment[]=[];
    for(const file of files)attachments.push({name:file.name,bytes:file.size,sha256:await checksum(file)});
    const info:DocumentInfo={...meta,id:identifier(),project:projectId,created:Date.now(),version:(parent?.version??0)+1,attachments};
    const db=this.db;
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(['index','content'],'readwrite');
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(new Error('Échec de stockage. Vérifiez le quota du navigateur.'));
      tx.objectStore('index').add(info);
      tx.objectStore('content').add({id:info.id,data,files} satisfies Body);
    });
    this.index.update(list=>[info,...list]);return info;
  }
  async content(doc:DocumentInfo):Promise<Body>{
    if(!this.db||doc.project!==this.active()?.id)throw new Error();
    const item:Body|undefined=await read(this.db.transaction('content').objectStore('content').get(doc.id));
    if(!item)throw new Error();
    return item;
  }
  ngOnDestroy(){this.db?.close();}
}

import { Injectable, computed, signal } from '@angular/core';
import { save, stored } from '../../core/remote';
import type { CrescentObservation } from '../hilal/crescent-observation.service';

export interface Observation {
  hilal?:CrescentObservation;
  id:string; subject:string; note:string; localTime:string; timezone:string; city:string;
  favorite:boolean; created:number; photo?:Blob; draft:boolean;
}
export interface CommunityGateway {
  publish(draft:{subject:string;note:string;groupId:string},signal:AbortSignal):Promise<{id:string;state:'pending'|'published'}>;
  report(postId:string,reason:string,signal:AbortSignal):Promise<void>;
  groups(signal:AbortSignal):Promise<{id:string;name:string;role:'member'|'moderator'|'owner'}[]>;
  withdraw(postId:string,signal:AbortSignal):Promise<void>;
}

class JournalStore {
  private readonly db=new Promise<IDBDatabase>((resolve,reject)=>{
    const open=indexedDB.open('lunaris.journal',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('entries',{keyPath:'id'});
    open.onsuccess=()=>resolve(open.result);
    open.onerror=()=>reject(open.error);
    open.onblocked=()=>reject(new Error());
  });
  async entries():Promise<Observation[]> {
    const db=await this.db;
    return new Promise((resolve,reject)=>{
      const query=db.transaction('entries').objectStore('entries').getAll();
      query.onsuccess=()=>resolve(query.result);
      query.onerror=()=>reject(query.error);
    });
  }
  async commit(id:string,item?:Observation){
    const db=await this.db;
    return new Promise<void>((resolve,reject)=>{
      const tx=db.transaction('entries','readwrite');
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
      if(item)tx.objectStore('entries').put(item);
      else tx.objectStore('entries').delete(id);
    });
  }
  async close(){try{(await this.db).close();}catch{/* storage unavailable */}}
}

@Injectable()
export class JournalService {
  private readonly store=new JournalStore();
  readonly history=signal<Observation[]>([]);
  readonly localOnly=signal(false);
  readonly busy=signal(true);
  readonly message=signal('');
  readonly nickname=signal('');
  readonly interests=signal('');
  readonly mode=signal('Historique');
  readonly visible=computed(()=>this.history().filter(e=>this.mode()==='Historique'||(this.mode()==='Favoris'?e.favorite:e.draft)));
  readonly urls=new Map<string,string>();
  readonly challenges=[
    {name:'Suivre le cycle lunaire',match:/lune|lunaire/i},
    {name:'Observer une planète',match:/jupiter|saturne|mars|vénus|mercure|uranus|neptune/i},
    {name:'Photographier le ciel',match:null}
  ];
  private closed=false;
  constructor(){
    const name=stored('alias'),interests=stored('interests');
    if(typeof name==='string')this.nickname.set(name);
    if(typeof interests==='string')this.interests.set(interests);
    void this.restore();
  }
  private async restore(){
    try{
      const entries=await this.store.entries();
      if(this.closed)return;
      for(const item of entries)if(item.photo)this.urls.set(item.id,URL.createObjectURL(item.photo));
      this.history.set(entries.sort((a,b)=>b.created-a.created));
    }catch{this.localOnly.set(true);}
    finally{this.busy.set(false);}
  }
  profile(name:string,interests:string){
    this.nickname.set(name.trim());this.interests.set(interests.trim());
    this.message.set(save('alias',this.nickname())&&save('interests',this.interests())?'Profil local enregistré.':'Profil temporaire.');
  }
  async add(entry:Omit<Observation,'id'|'created'|'favorite'|'photo'>,file?:File){
    if(this.busy()||!entry.subject.trim())return false;
    this.busy.set(true);
    try{
      let photo:Blob|undefined;
      if(file){
        if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw new Error();
        const bitmap=await createImageBitmap(file);
        try{
          const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
          const canvas=document.createElement('canvas');
          canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);
          photo=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(),'image/jpeg',.9));
        }finally{bitmap.close();}
      }
      const item:Observation={...entry,photo,created:Date.now(),id:crypto.getRandomValues(new Uint32Array(4)).join('-'),favorite:false};
      if(this.closed)return false;
      if(photo)this.urls.set(item.id,URL.createObjectURL(photo));
      await this.write(item);
      return true;
    }catch{this.message.set('Image non prise en charge. Choisissez un JPEG, PNG ou WebP de 12 Mio maximum.');return false;}
    finally{this.busy.set(false);}
  }
  async write(entry:Observation){
    try{await this.store.commit(entry.id,entry);}
    catch{this.localOnly.set(true);}
    this.history.update(entries=>[entry,...entries.filter(e=>e.id!==entry.id)].sort((a,b)=>b.created-a.created));
    this.message.set(this.localOnly()?'Écriture temporaire. Stockage local indisponible.':'Entrée enregistrée sur cet appareil.');
  }
  favorite(item:Observation){void this.write({...item,favorite:!item.favorite});}
  async remove(item:Observation){
    if(!window.confirm('Supprimer cette note et sa photo du carnet local ?'))return;
    try{await this.store.commit(item.id);}
    catch{this.message.set('Suppression impossible. Stockage indisponible.');return;}
    this.history.update(rows=>rows.filter(row=>row.id!==item.id));
    const url=this.urls.get(item.id);
    if(url)URL.revokeObjectURL(url);
    this.urls.delete(item.id);
    this.message.set('Entrée supprimée.');
  }
  draft(item:Observation){void this.write({...item,draft:!item.draft});}
  export(item:Observation){
    const url=URL.createObjectURL(new Blob([item.subject+'\n'+item.note],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='observation.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async share(item:Observation){
    const text=item.subject+'\n'+item.note;
    if(!navigator.share){this.export(item);return;}
    try{await navigator.share({text});}catch{this.message.set('Partage annulé ou indisponible.');}
  }
  ngOnDestroy(){this.closed=true;for(const url of this.urls.values())URL.revokeObjectURL(url);void this.store.close();}
}

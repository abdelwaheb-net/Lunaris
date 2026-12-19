import { Injectable, signal } from '@angular/core';
import { checksum, identifier } from './workspace';
import { record } from './remote';
import { exportJson } from './research-state';

export interface Experiment {
  domain:string; title:string; method:string; revision:string; sources:string[];
  inputs:unknown; parameters:unknown; steps:string[]; result:unknown; limits:string;
}
interface Proof { digest:string; signature:string; key:string; fingerprint:string }
interface Entry { id:string; at:number; title:string; domain:string; payload:string; proof?:Proof; error?:boolean }
const curve={name:'ECDSA',namedCurve:'P-256'};
const algorithm={name:'ECDSA',hash:'SHA-256'};
const encode=(input:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(input)));
const decode=(input:string)=>Uint8Array.from(atob(input),c=>c.charCodeAt(0));
const hash=(s:string)=>checksum(new Blob([s]));

@Injectable({providedIn:'root'})
export class Provenance {
  readonly entries=signal<Entry[]>([]);
  readonly actions=signal<{at:number;domain:string;action:string}[]>([]);
  private signer?:Promise<CryptoKeyPair>;
  log(domain:string,action:string){
    this.actions.update(list=>[{domain,action,at:Date.now()},...list].slice(0,150));
  }
  capture(run:Experiment){
    const id=identifier(),at=Date.now();
    const payload=JSON.stringify({...run,id,at,software:'Lunaris 10.0',schema:'lunaris-run-1'});
    const entry:Entry={id,at,title:run.title,domain:run.domain,payload};
    this.entries.update(all=>{
      const kept:Entry[]=[];let size=0;
      for(const item of [entry,...all].slice(0,40)){
        size+=item.payload.length;
        if(size>16000000&&kept.length)break;
        kept.push(item);
      }
      return kept;
    });
    this.log(run.domain,'Dossier créé · '+run.title);
    void this.sign(entry);
    return id;
  }
  private async sign(entry:Entry){
    try{
      const pair=await (this.signer??=crypto.subtle.generateKey(curve,false,['sign','verify']));
      const key=encode(await crypto.subtle.exportKey('spki',pair.publicKey));
      const digest=await hash(entry.payload);
      const signature=encode(await crypto.subtle.sign(algorithm,pair.privateKey,new TextEncoder().encode(entry.payload)));
      const proof={key,digest,signature,fingerprint:await hash(key)};
      this.entries.update(list=>list.map(x=>x.id===entry.id?{...x,proof}:x));
    }catch{
      this.entries.update(list=>list.map(x=>x.id===entry.id?{...x,error:true}:x));
      this.log('Intégrité','Signature indisponible');
    }
  }
  export(entry:Entry){
    exportJson('lunaris-'+entry.id,{payload:entry.payload,proof:entry.proof??null});
    this.log(entry.domain,'Export local · '+entry.id);
  }
  async verify(file:File){
    if(file.size>48000000)throw new Error();
    const packet:unknown=JSON.parse(await file.text());
    if(!record(packet)||typeof packet['payload']!=='string'||!record(packet['proof']))throw new Error();
    const p=packet['proof'],body=packet['payload'],key=p['key'],signature=p['signature'];
    if(typeof key!=='string'||key.length>256||typeof signature!=='string'||signature.length>128||
      await hash(body)!==p['digest']||await hash(key)!==p['fingerprint'])throw new Error();
    const publicKey=await crypto.subtle.importKey('spki',decode(key),curve,false,['verify']);
    if(!await crypto.subtle.verify(algorithm,publicKey,decode(signature),new TextEncoder().encode(body)))throw new Error();
    const data:unknown=JSON.parse(body);
    if(!record(data)||data['schema']!=='lunaris-run-1'||typeof data['title']!=='string')throw new Error();
    return {data,label:data['title'].slice(0,200)+' · clé '+String(p['fingerprint'])};
  }
}

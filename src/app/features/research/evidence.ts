import { Injectable } from '@angular/core';
import { config, hour } from '../../core/config';
import { numeric, record } from '../../core/remote';
import { Citation, sources } from '../../core/science-data';
import { published } from './publications';

export interface Measurement {value:number;low:number|null;high:number|null}
export interface Paper {
  name:string;source:Citation;radius:Measurement|null;flux:Measurement|null;period:number|null;temperature:number|null;
}
interface Collection {rows:Paper[];origin:string;received:string;query:string;warning?:string}
const columns='hostname,pl_name,pl_refname,pl_rade,pl_radeerr1,pl_radeerr2,pl_radelim,pl_orbper,pl_insol,pl_insollim,pl_insolerr1,pl_insolerr2,pl_eqt,pl_eqtlim,st_teff';
function parse(rows:unknown,host:string):Paper[]{
  if(!Array.isArray(rows))throw new Error();
  return rows.flatMap((r:unknown):Paper[]=>{
    if(!record(r)||r['hostname']!==host||typeof r['pl_name']!=='string')return [];
    const ref=String(r['pl_refname']??'');
    const href=ref.match(/https:\/\/ui\.adsabs\.harvard\.edu\/abs\/[A-Za-z0-9.+_%&-]+\/abstract/)?.[0];
    const label=ref.match(/>([^<>]{1,140})<\/a>/i)?.[1];
    const measure=(key:string):Measurement|null=>{
      const value=numeric(r[key]),minus=numeric(r[key+'err2']),plus=numeric(r[key+'err1']);
      if(value===null||value<=0||numeric(r[key+'lim'])!==0)return null;
      return {value,low:minus!==null&&minus<=0?value+minus:null,high:plus!==null&&plus>=0?value+plus:null};
    };
    return [{name:r['pl_name'],radius:measure('pl_rade'),flux:measure('pl_insol'),period:numeric(r['pl_orbper']),
      temperature:measure('pl_eqt')?.value??null,
      source:href&&label?{name:label,url:href}:sources.exoplanets}];
  });
}
export function localPapers(){return parse(published,'TRAPPIST-1');}
export function disagreements(rows:Paper[]){
  const flags:string[]=[];
  for(const key of ['radius','flux'] as const){
    const intervals=rows.flatMap(r=>{
      const m=r[key];
      return m&&m.low!==null&&m.high!==null?[{low:m.low,high:m.high,label:r.source.name,url:r.source.url}]:[];
    });
    const left=intervals.sort((a,b)=>a.high-b.high)[0];
    const right=intervals.sort((a,b)=>b.low-a.low)[0];
    if(left&&right&&left.high<right.low&&left.url!==right.url){
      flags.push((key==='radius'?'Rayon':'Flux')+' · intervalles disjoints entre '+left.label+' et '+right.label+'. Vérifier modèles et barres d’erreur.');
    }
  }
  return flags;
}

@Injectable({providedIn:'root'})
export class PublicationConnector {
  private readonly cache=new Map<string,Collection>();
  private next=0;
  async collect(host:string,network:boolean,signal:AbortSignal):Promise<Collection>{
    const query="select top 80 "+columns+" from ps where hostname='"+host.replaceAll("'","''")+"' order by pl_name,pl_pubdate desc";
    const local=(warning?:string):Collection=>({rows:parse(published,host),origin:host==='TRAPPIST-1'?'PS · extrait local':'Aucun extrait PS pour cet hôte',
      received:host==='TRAPPIST-1'?'2026-12-18':'—',query:host==='TRAPPIST-1'?query:'',warning});
    if(!network)return local();
    const cached=this.cache.get(host);
    if(cached&&Date.now()-Date.parse(cached.received)<6*hour)return {...cached,origin:'PS · cache local de session'};
    if(Date.now()<this.next)return local('Délai entre requêtes en cours. Recherche locale.');
    if(!/^[a-z0-9 .+_()\-]{1,90}$/i.test(host))return local('Nom non pris en charge par le connecteur TAP.');
    this.next=Date.now()+5000;
    try{
      const res=await fetch(config.exoplanets+'?'+new URLSearchParams({format:'json',query}),
        {signal:AbortSignal.any([signal,AbortSignal.timeout(22000)]),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if(!res.ok){if(res.status===429)this.next=Date.now()+60000;throw new Error();}
      const rows=parse(await res.json(),host);
      if(!rows.length)return local('Aucune publication exploitable reçue.');
      const entry={rows,query,origin:'NASA TAP · PS',received:new Date().toISOString()};
      if(this.cache.size>=30)this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(host,entry);return entry;
    }catch{signal.throwIfAborted();return local('Service TAP indisponible. Résultats limités aux données locales.');}
  }
}

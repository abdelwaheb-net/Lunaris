import { Injectable, inject } from '@angular/core';
import { record } from '../../core/remote';
import { normalize } from '../../core/body-facts';
import { Paper, PublicationConnector, disagreements } from '../research/evidence';

export interface Article{
  title:string;url:string;authors:string;date:string;origin:string;retrieved:string;
  method:string;result:string;summary:string;references:string[];paper?:Paper;
}
export function secureUrl(value:string){
  try{const url=new URL(value);return value.length<=600&&url.protocol==='https:'&&!url.username&&!url.password;}
  catch{return false;}
}
function doiLink(doi:unknown){
  return typeof doi==='string'&&/^10\.\d{4,9}\/[^\s<>]{1,250}$/i.test(doi)?'https://doi.org/'+encodeURIComponent(doi).replace(/%2F/ig,'/'):'';
}
const plain=(value:unknown)=>typeof value==='string'?value.slice(0,15000).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():'';
export function extract(text:string){
  const sentences=plain(text).split(/(?<=[.?!])\s+/u).filter(s=>s.length>18);
  const find=(pattern:RegExp)=>sentences.find(x=>pattern.test(normalize(x)))?.slice(0,420)??'';
  return {summary:sentences[0]?.slice(0,420)??'',method:find(/method|using |we use|we analy|measur|utilis|mesur|simulat|observ|spectro/),
    result:find(/we find|we found|we report|result|reveal|show|suggest|detect|montr|constat|conclu/)};
}
export function conflicts(rows:Article[]){
  const papers=rows.flatMap(a=>a.paper?[a.paper]:[]);
  return [...new Set(papers.map(x=>x.name))].flatMap(name=>disagreements(papers.filter(x=>x.name===name)).map(s=>name+' · '+s));
}
@Injectable({providedIn:'root'})
export class Literature{
  private readonly connector=inject(PublicationConnector);
  private next=0;
  async nasa(host:string,network:boolean,signal:AbortSignal){
    const set=await this.connector.collect(host,network,signal);
    const items=set.rows.map((p):Article=>{
      const value=(v:Paper['radius'])=>v?v.value+' ['+(v.low??'?')+' … '+(v.high??'?')+']':'—';
      return {title:p.name+' · '+p.source.name,url:p.source.url,authors:'',date:p.source.name.match(/\b(?:19|20)\d\d\b/)?.[0]??'',
        method:'',result:'Rayon '+value(p.radius)+' R⊕ · flux '+value(p.flux)+' S⊕ · période '+(p.period??'—')+' j',
        summary:'Ligne PS. Consulter la référence pour la méthode.',references:[],origin:set.origin+' · '+set.query,retrieved:set.received,paper:p};
    });
    return {items,message:set.warning||set.origin+' · '+set.received};
  }
  async crossref(query:string,signal:AbortSignal){
    const term=query.trim();
    if(term.length<3||term.length>160)throw new Error('Saisissez 3 à 160 caractères pour la recherche publique.');
    if(this.next>Date.now())throw new Error('Veuillez espacer les recherches de cinq secondes.');
    this.next=Date.now()+5000;
    const params=new URLSearchParams({'query.bibliographic':term,rows:'6'});
    const res=await fetch('https://api.crossref.org/works?'+params,{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
      credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
    if(!res.ok||!res.body)throw new Error('Crossref indisponible · HTTP '+res.status);
    const reader=res.body.getReader(),decoder=new TextDecoder();
    let size=0,json='';
    while(true){
      const part=await reader.read();if(part.done)break;
      size+=part.value.byteLength;if(size>2097152){await reader.cancel();throw new Error('Réponse trop volumineuse.');}
      json+=decoder.decode(part.value,{stream:true});
    }
    const v:unknown=JSON.parse(json+decoder.decode());
    if(!record(v)||!record(v['message'])||!Array.isArray(v['message']['items']))throw new Error('Format Crossref incompatible.');
    const items:Article[]=[];
    for(const row of v['message']['items'].slice(0,6)){
      if(!record(row))continue;
      const url=doiLink(row['DOI']),title=Array.isArray(row['title'])?plain(row['title'][0]).slice(0,320):'';
      if(!url||!title)continue;
      const date=row['published'],parts=record(date)?date['date-parts']:null;
      const year=Array.isArray(parts)&&Array.isArray(parts[0])&&Number.isInteger(parts[0][0])?String(parts[0][0]):'';
      const refs=Array.isArray(row['reference'])?row['reference'].slice(0,40).map(r=>record(r)?doiLink(r['DOI']):'').filter(Boolean):[];
      const authors=Array.isArray(row['author'])?row['author'].slice(0,8).map(r=>record(r)?[plain(r['given']),plain(r['family'])||plain(r['name'])].join(' ').trim():'').filter(Boolean).join(', ').slice(0,400):'';
      items.push({title,url,date:year,authors,origin:'Crossref · '+term,retrieved:new Date().toISOString(),references:refs,...extract(plain(row['abstract']))});
    }
    return {items,message:items.length?'Métadonnées Crossref. Extraits automatiques du résumé à vérifier.':'Aucune notice exploitable reçue.'};
  }
}

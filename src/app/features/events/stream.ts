import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { GeoVector, Body, EquatorFromVector } from 'astronomy-engine';
import { record } from '../../core/remote';
import { Provenance } from '../../core/provenance';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { NearEarthObjectsService } from '../defense/near-earth.service';
import { archive } from '../defense/esa';

export const families=['Supernova','Nova','Sursaut gamma','Transitoire optique','Onde gravitationnelle','Éruption solaire',
  'Éjection coronale','Comète','Astéroïde','Occultation','Transit','Variabilité stellaire','Circulaire'] as const;
export interface Notice{
  id:string;title:string;time:number;type:string;source:string;url:string;detail:string;
  target:string;timing:'instant'|'publication'|'jour'|'TDB';ra?:number;dec?:number;
}
export interface Version extends Notice {received:number;prior:Notice[];conflict:boolean}
const stamp=(t:unknown):t is number=>typeof t==='number'&&Number.isSafeInteger(t)&&t>=-2208988800000&&t<4133980800000;
const field=(v:unknown,max=180)=>typeof v==='string'?v.trim().slice(0,max):'';
function parse(v:unknown):Notice{
  if(!record(v))throw new Error();
  if(Number.isSafeInteger(v['circularId'])&&Number(v['circularId'])>0&&stamp(v['createdOn'])&&field(v['subject'])){
    const id=String(v['circularId']),title=field(v['subject']);
    const type=/\bGRB/i.test(title)?families[2]:/LIGO|Virgo|KAGRA|\bGW\d/i.test(title)?families[4]:
      /supernova|\bSN\s?20/i.test(title)?families[0]:/\bnova\b/i.test(title)?families[1]:/optical transient/i.test(title)?families[3]:'Circulaire';
    return {id:'GCN-'+id,time:v['createdOn'],timing:'publication',type,title,target:field(v['eventId']),
      source:'GCN · fichier déclaré',detail:'Catégorie déduite du titre. Contrôler la circulaire originale.',url:'https://gcn.nasa.gov/circulars/'+id};
  }
  const url=new URL(field(v['url'],500)),id=field(v['id'],80),title=field(v['title']),target=field(v['target']);
  const ra=v['ra'],dec=v['dec'],type=families.find(t=>t===v['type']);
  if(!stamp(v['time'])||!type||!target||!title||!id||url.protocol!=='https:'||url.username||url.password||
    typeof ra!=='number'||ra<0||ra>=360||typeof dec!=='number'||Math.abs(dec)>90||!Number.isFinite(ra+dec))throw new Error();
  return {id:'fichier-'+url.host+'-'+id,title,type,time:v['time'],target,ra,dec,source:url.host+' · fichier déclaré',
    url:url.href,timing:'instant',detail:field(v['detail'],600)};
}

@Injectable({providedIn:'root'})
export class CosmicStream{
  readonly weather=inject(SpaceWeatherService);
  private readonly neo=inject(NearEarthObjectsService);
  private readonly audit=inject(Provenance);
  readonly rows=signal<Version[]>([]);
  readonly updates=signal(0);
  readonly notice=signal('');
  readonly revisions=computed(()=>this.rows().filter(r=>r.conflict));
  constructor(){
    this.merge(archive.map(a=>({id:'ESA-'+a.name+a.date,time:Date.parse(a.date+'T00:00Z'),timing:'jour',type:a.kind,
      source:'ESA NEOCC · archive du 18/12/2026',title:a.name,target:a.name,detail:a.km+' km · distance estimée',
      url:'https://neo.ssa.esa.int/close-approaches'})),Date.UTC(2026,11,18,11,52),false);
    effect(()=>{
      for(const key of ['flares','cme'] as const){
        const feed=this.weather[key],data=feed.data(),flare=key==='flares';
        if(!data)continue;
        this.merge(data.filter(b=>stamp(b.time)).slice(0,250).map(b=>{
          const eq=EquatorFromVector(GeoVector(Body.Sun,new Date(b.time),true));
          return {id:key+'-'+(flare?b.time:b.title),time:b.time,timing:'instant',title:b.title,detail:b.detail.slice(0,600),target:'Soleil',
            ra:eq.ra*15,dec:eq.dec,type:flare?'Éruption solaire':'Éjection coronale',source:flare?'NOAA GOES':'NASA DONKI',
            url:flare?'https://www.swpc.noaa.gov/products/goes-x-ray-flux':'https://ccmc.gsfc.nasa.gov/DONKI/'};
        }),feed.fetched());
      }
      const cad=this.neo.feed.data();
      if(cad)this.merge(cad.rows.slice(0,150).map(a=>({id:'JPL-'+a.name+a.date,time:Date.parse(a.date+'Z'),timing:'TDB',
        title:a.name,target:a.name,detail:a.km+' km · distance estimée',type:a.kind,source:'JPL CAD',url:'https://ssd-api.jpl.nasa.gov/doc/cad.html'})),this.neo.feed.fetched());
    });
  }
  refresh(){this.weather.refresh('flares');this.weather.refresh('cme');}
  private merge(batch:Notice[],received:number,notify=true){
    let changed=0;
    this.rows.update(rows=>{
      const index=new Map(rows.map(r=>[r.id,r]));
      for(const n of batch){
        if(!stamp(n.time))continue;
        const old=index.get(n.id);
        let prior:Notice[]=[];
        if(old){
          const {received:at,prior:versions,conflict,...last}=old;
          if(JSON.stringify(last)===JSON.stringify(n))continue;
          prior=[last,...versions].slice(0,4);
        }
        index.set(n.id,{...n,prior,conflict:!!old,received});changed++;
      }
      return [...index.values()].sort((a,b)=>b.received-a.received).slice(0,800);
    });
    if(notify&&changed){this.updates.update(v=>v+changed);this.audit.log('Veille',changed+' ajouts ou révisions');}
  }
  async import(file?:File|null){
    if(!file)return;
    try{
      if(file.size>2000000)throw new Error();
      const data:unknown=JSON.parse(await file.text());
      const rows:unknown[]=Array.isArray(data)?data:[data];
      if(!rows.length||rows.length>300)throw new Error();
      const list=rows.map(parse);
      this.merge(list,Date.now());
      this.notice.set(list.length+' entrées examinées. Origine déclarée, sans authentification.');
    }catch{this.notice.set('Fichier ou valeurs incompatibles. Aucun ajout.');}
  }
  related(n:Notice){
    return this.rows().filter(r=>r.id!==n.id&&(
      (n.target&&r.target===n.target&&n.target!=='Soleil')||
      (r.timing==='instant'&&n.timing==='instant'&&r.source!==n.source&&Math.abs(n.time-r.time)<=1800000))).slice(0,8);
  }
}

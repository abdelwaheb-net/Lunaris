import { Injectable, computed, inject, signal } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { KM_PER_AU } from 'astronomy-engine';
import { config } from '../../core/config';
import { Remote, numeric, record } from '../../core/remote';
import { NotificationService } from '../notifications/notifications.service';
import { archive } from './esa';

export interface Orbit {epoch:number;a:number;e:number;i:number;node:number;arg:number}
export interface Approach {
  name:string;date:string;km:number;diameter:number|null;estimated:boolean;speed:number|null;kind:'Astéroïde'|'Comète';
  source?:string;orbit?:Orbit;solution?:string;timeSigma?:string;minimum?:number|null;maximum?:number|null;diameterSigma?:number|null;
}
function parseCad(raw:unknown,kind:Approach['kind']):Approach[]{
  if(!record(raw)||!record(raw['signature'])||raw['signature']['version']!=='1.5')throw new Error();
  if(numeric(raw['count'])===0)return [];
  const fields=raw['fields'],data=raw['data'];
  if(!Array.isArray(fields)||!Array.isArray(data))throw new Error();
  return data.map((row:unknown):Approach=>{
    if(!Array.isArray(row))throw new Error();
    const field=(key:string):unknown=>row[fields.indexOf(key)];
    const number=(key:string)=>numeric(field(key));
    const name=field('des'),jd=number('jd'),dist=number('dist'),diameter=number('diameter');
    if(typeof name!=='string'||!jd||!dist||dist<0)throw new Error();
    const date=new Date((jd-2440587.5)*86400000).toISOString().slice(0,16);
    return {name,date,km:Math.round(dist*KM_PER_AU),speed:number('v_rel'),kind,estimated:true,
      diameter:diameter===null?null:diameter*1000,diameterSigma:number('diameter_sigma'),
      solution:String(field('orbit_id')??'—'),minimum:number('dist_min'),maximum:number('dist_max'),
      timeSigma:String(field('t_sigma_f')??'—')};
  });
}

@Injectable({providedIn:'root'})
export class NearEarthObjectsService{
  private readonly clock=inject(AstronomicalTimeService);
  private readonly today=computed(()=>new Date(this.clock.minute()).toISOString().slice(0,10));
  readonly available=!!config.gateway;
  readonly feed=new Remote<{rows:Approach[];received:string}>('cad');
  readonly sentry=new Remote<{received:string;rows:{des:string;ip:number;span:string;last:string}[]}>('sentry');
  readonly alerts=inject(NotificationService);
  readonly comparison=signal<Approach[]>([]);
  readonly query=signal('');
  readonly filterSentry=signal('');
  readonly solutions=computed(()=>{
    const filter=this.filterSentry().trim().toLowerCase().replaceAll(' ','');
    return filter?this.sentry.data()?.rows.filter(o=>o.des.toLowerCase().replaceAll(' ','').includes(filter)).slice(0,20)??[]:[];
  });
  readSentry(){
    if(!config.gateway||this.sentry.status()==='loading'||Date.now()-this.sentry.fetched()<60000)return;
    const url=new URL(config.gateway.replace(/\/$/,'')+'/sentry',document.baseURI);
    void this.sentry.load(async signal=>{
      const res=await fetch(url,{mode:'same-origin',redirect:'error',signal});
      if(!res.ok)throw new Error();
      const data:unknown=await res.json();
      if(!record(data)||!record(data['signature'])||data['signature']['version']!=='2.0'||!Array.isArray(data['data']))throw new Error();
      const rows=data['data'].flatMap((r:unknown)=>{
        if(!record(r)||typeof r['des']!=='string'||typeof r['range']!=='string')return [];
        const ip=numeric(r['ip']);
        return ip===null||ip<0||ip>1?[]:[{des:r['des'],ip,span:r['range'],last:String(r['last_obs']??'—')}];
      });
      if(data['data'].length&&!rows.length)throw new Error();
      return {rows,received:res.headers.get('x-upstream-received')??'inconnue'};
    },45000);
  }
  compare(row:Approach){
    this.comparison.update(list=>list.includes(row)?list.filter(o=>o!==row):[...list,row].slice(-4));
  }
  review(row:Approach){
    const time=Date.parse(row.date.slice(0,10)+'T00:00:00Z')-86400000;
    return time>this.clock.now()?{time,title:'Revoir la fiche de '+row.name+' · veille du '+row.date.slice(0,10)}:null;
  }
  readonly period=signal('');
  readonly kind=signal('');
  readonly selected=signal<Approach|null>(null);
  readonly rows=computed(()=>{
    const today=this.today();
    const period=this.period();
    return (this.feed.data()?.rows??archive).filter(item=>(!period||(period==='past'?item.date.slice(0,10)<today:item.date.slice(0,10)>=today))
      &&(!this.kind()||item.kind===this.kind())&&item.name.toLowerCase().includes(this.query().toLowerCase().trim()))
      .sort((a,b)=>a.date.localeCompare(b.date));
  });
  readonly item=computed(()=>{
    const row=this.selected();
    return row&&this.rows().includes(row)?row:this.rows().find(x=>x.orbit)??this.rows()[0];
  });
  readonly projection=computed(()=>{
    const orbit=this.item()?.orbit;
    if(!orbit)return null;
    const {a,e,node,arg,i}=orbit,rad=Math.PI/180;
    const r=122/Math.max(1,a*(1+e));
    const path=Array.from({length:241},(_,index)=>{
      const anomaly=index*Math.PI/120;
      const distance=r*a*(1-e*e)/(1+e*Math.cos(anomaly));
      const u=anomaly+arg*rad,n=node*rad;
      const x=distance*(Math.cos(n)*Math.cos(u)-Math.sin(n)*Math.sin(u)*Math.cos(i*rad));
      const y=distance*(Math.sin(n)*Math.cos(u)+Math.cos(n)*Math.sin(u)*Math.cos(i*rad));
      return x.toFixed(2)+','+(-y).toFixed(2);
    }).join(' ');
    return {path,r};
  });
  sbdb(row:Approach){return 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr='+encodeURIComponent(row.name);}
  reset(){this.feed.clear();this.selected.set(null);this.period.set('');this.kind.set('');this.query.set('');}
  load(kind:Approach['kind']){
    if(!config.gateway)return;
    this.reset();
    const url=new URL(config.gateway.replace(/\/$/,'')+(kind==='Comète'?'/comets':'/approaches'),document.baseURI);
    void this.feed.load(async signal=>{
      const res=await fetch(url,{signal,mode:'same-origin'});
      if(!res.ok)throw new Error();
      return {rows:parseCad(await res.json(),kind),received:res.headers.get('x-upstream-received')??'inconnue'};
    },40000);
  }
}

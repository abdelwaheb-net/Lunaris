import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Body } from 'astronomy-engine';
import { SatRec, degreesLat, degreesLong, eciToEcf, eciToGeodetic, ecfToLookAngles,
  gstime, jday, propagate, radiansToDegrees, sunPos, twoline2satrec, json2satrec, OMMJsonObject } from 'satellite.js';
import { EphemerisService } from '../../core/luminaries.service';
import { direction } from '../../core/ephemeris';
import { dayMs, hour, minute, config } from '../../core/config';
import { getJson, numeric, record, Remote, stored, save } from '../../core/remote';
import type { Pair } from '../../shared/earth-map.component';
import { NotificationService } from '../notifications/notifications.service';

export interface Device { id:number;name:string }
export interface Orbit extends Device { epoch:number; satellite:SatRec; source:string;raw:string|OMMJsonObject }
export const groups=['STATIONS','GPS-OPS','GALILEO'] as const;
type Group=typeof groups[number];
interface Pass { start:number; end:number; max:number; bearing:number }
interface Fix { coord:Pair; altitude:number; speed:number; time:number }
export const objects = [{id:25544,name:'ISS'}, {id:48274,name:'Tiangong'}, {id:20580,name:'Hubble'}];

function parseTle(raw:string,{id,name}:Device,source:string):Orbit {
  if(raw.length>1024)throw new Error();
  const lines=raw.trim().split(/\r?\n/).filter(l=>/^[12] /.test(l));
  if(lines.length!==2 || !lines[0].startsWith('1 ') || !lines[1].startsWith('2 ') ||
    lines.some(line=>line.length!==69 || !/^\d$/.test(line[68]) || Number(line.slice(2,7))!==id ||
      [...line.slice(0,68)].reduce((n,c)=>n+(c==='-'?1:Number(c)||0),0)%10!==Number(line[68]))) throw new Error();
  const satellite=twoline2satrec(lines[0],lines[1]);
  const epoch=Math.round((satellite.jdsatepoch-2440587.5)*dayMs);
  if(!Number.isFinite(epoch) || !fix(satellite,epoch)) throw new Error();
  return {id,name,epoch,satellite,source,raw};
}
function parseGP(input:unknown,source:string):Orbit{
  if(!record(input)||!String(input['CCSDS_OMM_VERS']??'3.0').startsWith('3.')||typeof input['OBJECT_NAME']!=='string'||typeof input['EPOCH']!=='string'||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z?$/.test(input['EPOCH'])||
    (input['TIME_SYSTEM']??'UTC')!=='UTC'||(input['CENTER_NAME']??'EARTH')!=='EARTH'||
    (input['REF_FRAME']??'TEME')!=='TEME'||(input['MEAN_ELEMENT_THEORY']??'SGP4')!=='SGP4')throw new Error();
  const n=(key:string,min=-1e6,max=1e6)=>{
    const v=numeric(input[key]);if(v===null||v<min||v>max)throw new Error();return v;
  };
  const id=n('NORAD_CAT_ID',1,999999999),name=input['OBJECT_NAME'].trim().slice(0,100);
  if(!Number.isInteger(id)||!name)throw new Error();
  const raw:OMMJsonObject={OBJECT_NAME:name,OBJECT_ID:typeof input['OBJECT_ID']==='string'?input['OBJECT_ID'].slice(0,32):'',
    EPOCH:input['EPOCH'],NORAD_CAT_ID:id,MEAN_MOTION:n('MEAN_MOTION',.01,20),ECCENTRICITY:n('ECCENTRICITY',0,.9999999),
    INCLINATION:n('INCLINATION',0,180),RA_OF_ASC_NODE:n('RA_OF_ASC_NODE',0,360),ARG_OF_PERICENTER:n('ARG_OF_PERICENTER',0,360),
    MEAN_ANOMALY:n('MEAN_ANOMALY',0,360),BSTAR:n('BSTAR'),MEAN_MOTION_DOT:n('MEAN_MOTION_DOT'),
    MEAN_MOTION_DDOT:n('MEAN_MOTION_DDOT'),ELEMENT_SET_NO:n('ELEMENT_SET_NO',0)};
  const satellite=json2satrec(raw),epoch=Math.round((satellite.jdsatepoch-2440587.5)*dayMs);
  if(!Number.isFinite(epoch)||!fix(satellite,epoch))throw new Error();
  return {id,name,epoch,satellite,source,raw};
}
function fix(sat:SatRec,time:number):Fix|null {
  const date=new Date(time);
  const pv=propagate(sat,date);
  if(!pv)return null;
  const geo=eciToGeodetic(pv.position,gstime(date));
  const {x,y,z}=pv.velocity;
  const speed=Math.hypot(x,y,z);
  if(geo.height<=0||!Number.isFinite(geo.height+geo.latitude+geo.longitude+speed))return null;
  return {coord:[degreesLat(geo.latitude),degreesLong(geo.longitude)],altitude:geo.height,speed,time};
}
function inSunlight(p:{x:number;y:number;z:number},date:Date) {
  const [x,y,z]=sunPos(jday(date)).rsun;
  const dot=(x*p.x+y*p.y+z*p.z)/Math.hypot(x,y,z);
  return dot>=0 || p.x*p.x+p.y*p.y+p.z*p.z-dot*dot>6378.137**2;
}

type Entry=Omit<Orbit,'satellite'>;
function unpack(item:unknown):Orbit{
  if(!record(item)||typeof item['id']!=='number'||typeof item['name']!=='string'||typeof item['source']!=='string')throw new Error();
  const source=item['source'].slice(0,96);
  return typeof item['raw']==='string'?parseTle(item['raw'],{id:item['id'],name:item['name']},source):parseGP(item['raw'],source);
}
function prior(){
  const list=stored('orbit-history');
  const records:Orbit[]=[];
  if(Array.isArray(list))for(const e of list.slice(0,48)){try{records.push(unpack(e));}catch{/* ignore invalid local entries */}}
  return records;
}
function groupRows(raw:unknown,source:string){
  if(!Array.isArray(raw)||raw.length>500)throw new Error();
  const rows=new Map<number,Orbit>();
  for(const value of raw){
    try{const o=parseGP(value,source);rows.set(o.id,o);}catch{/* individual corrupt element sets are discarded */}
  }
  if(!rows.size)throw new Error();
  return [...rows.values()];
}
export function snapshot(o:Orbit):Entry{
  const {satellite,...entry}=o;
  return entry;
}
export function estimate(o:Orbit,time:number){
  return Number.isFinite(time)&&Math.abs(time-o.epoch)<=7*dayMs?fix(o.satellite,time):null;
}
@Injectable({providedIn:'root'})
export class OrbitalTrack {
  readonly object=signal<Device>(objects[0]);
  readonly orbit=new Remote<Orbit>('elements');
  readonly group=new Remote<Orbit[]>('groups');
  readonly history=signal(prior());
  readonly temporary=signal(false);
  readonly groupName=signal('');
  readonly query=signal('');
  readonly catalogue=computed(()=>{
    const map=new Map<number,Device>();
    for(const o of [...objects,...this.history().slice().reverse(),...(this.group.data()??[])])map.set(o.id,o);
    return [...map.values()];
  });
  readonly choices=computed(()=>{
    const text=this.query().trim().toLowerCase();
    return this.catalogue().filter(o=>o.name.toLowerCase().includes(text)||String(o.id).includes(text));
  });
  readonly epochs=computed(()=>this.history().filter(h=>h.id===this.object().id));
  private next=0;
  private blocked=0;
  private groupAt=0;
  private readonly memory=new Map<string,{at:number;rows:Orbit[]}>();
  private async request(key:string,signal:AbortSignal){
    const remembered=this.memory.get(key);
    if(remembered&&Date.now()-remembered.at<2*hour)return remembered.rows;
    const cache=stored('gp.'+key);
    if(record(cache)&&typeof cache['at']==='number'&&Date.now()>=cache['at']&&Date.now()-cache['at']<2*hour){
      try{
        const cached=groupRows(cache['rows'],'CelesTrak · '+key+' · cache');
        if(key.startsWith('GROUP=')||cached.length===1&&cached[0].id===Number(key.slice(6)))return cached;
      }catch{/* fetch if damaged */}
    }
    if(Date.now()<this.blocked)throw new Error();
    const slot=Math.max(Date.now(),this.next);
    this.next=slot+3000;
    if(slot>Date.now())await new Promise<void>((resolve,reject)=>{
      const handle=window.setTimeout(resolve,slot-Date.now());
      signal.addEventListener('abort',()=>{clearTimeout(handle);reject(signal.reason);},{once:true});
    });
    signal.throwIfAborted();
    if(Date.now()<this.blocked)throw new Error();
    const res=await fetch(config.elements+'?'+key+'&FORMAT=JSON',{signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok){this.blocked=Date.now()+(res.status===429||res.status===403?2*hour:minute);throw new Error();}
    const raw=await res.text();
    if(raw.length>2000000)throw new Error();
    const list=groupRows(JSON.parse(raw),'CelesTrak · '+key);
    if(key.startsWith('CATNR=')&&(list.length!==1||list[0].id!==Number(key.slice(6))))throw new Error();
    if(this.memory.size>=50)this.memory.delete(this.memory.keys().next().value!);
    this.memory.set(key,{at:Date.now(),rows:list});
    if(!save('gp.'+key,{at:Date.now(),rows:list.map(o=>o.raw)}))this.temporary.set(true);
    return list;
  }
  loadGroup(key:Group){
    if(!groups.includes(key)||this.group.status()==='loading')return;
    this.groupName.set(key);
    return this.group.load(async signal=>{
      const rows=await this.request('GROUP='+key,signal);
      const cache=stored('gp.GROUP='+key);
      this.groupAt=record(cache)&&typeof cache['at']==='number'?cache['at']:Date.now();
      return rows;
    });
  }
  at(time:number){
    const o=this.orbit.data();return o?estimate(o,time):null;
  }
  arc(start:number){
    const o=this.orbit.data(),path:Fix[]=[];
    if(!o)return path;
    const span=Math.min(1440,2*Math.PI/o.satellite.no)*minute;
    for(let i=0;i<=180;i++){
      const p=this.at(start+span*i/180);
      if(!p)break;
      path.push(p);
    }
    return path;
  }
  trace(start:number){return this.arc(start).map(f=>f.coord);}
  constellation(time:number){
    return (this.group.data()??[]).flatMap(o=>{
      const p=estimate(o,time);return p?[{...p,id:o.id,name:o.name}]:[];
    });
  }
  async load(object:Device,manual?:string,previous?:Orbit){
    if(this.orbit.status()==='loading'&&!manual&&!previous&&object.id===this.object().id)return;
    if(!Number.isInteger(object.id)||object.id<=0||object.id>999999999)return;
    this.object.set(object);
    await this.orbit.load(async signal=>{
      if(manual!==undefined)return parseTle(manual,object,'Saisie TLE locale');
      if(previous&&previous.id===object.id)return previous;
      const group=Date.now()-this.groupAt<2*hour?this.group.data()?.find(o=>o.id===object.id):undefined;
      return group??(await this.request('CATNR='+object.id,signal))[0];
    });
    const o=this.orbit.data();
    if(!o||o.id!==object.id)return;
    this.object.set({id:o.id,name:o.name});
    this.history.update(list=>[o,...list.filter(v=>v.id!==o.id||v.epoch!==o.epoch)].slice(0,48));
    if(!save('orbit-history',this.history().map(snapshot)))this.temporary.set(true);
  }
}

@Injectable({providedIn:'root'})
export class SatellitesService {
  private readonly core=inject(EphemerisService);
  readonly alerts=inject(NotificationService);
  readonly time=this.core.time;
  readonly track=inject(OrbitalTrack);
  readonly object=this.track.object;
  readonly orbit=this.track.orbit;
  readonly external=new Remote<Fix>();
  private readonly usable=computed(()=>{
    const orbit=this.orbit.data();
    return orbit && Math.abs(this.time.minute()-orbit.epoch)<=7*dayMs ? orbit : null;
  });
  readonly current=computed(()=>this.track.at(this.time.now()));
  readonly path=computed(()=>this.track.trace(this.time.minute()));
  load(object:Device,manual?:string,previous?:Orbit){
    this.external.clear();
    return this.track.load(object,manual,previous);
  }
  private readonly period=computed(()=>Math.floor(this.time.minute()/(10*minute))*10*minute);
  readonly passes=computed(()=>{
    const orbit=this.usable();
    const start=this.period();
    if(!orbit)return [];
    const end=Math.min(start+dayMs*2,orbit.epoch+7*dayMs);
    const site=this.core.site();
    const observer={latitude:site.latitude*Math.PI/180,longitude:site.longitude*Math.PI/180,height:site.height/1000};
    const passes:Pass[]=[];
    let current:Pass|undefined;
    for(let t=start;t<end;t+=30000){
      const date=new Date(t);
      const pv=propagate(orbit.satellite,date);
      if(!pv){current=undefined;continue;}
      const view=ecfToLookAngles(observer,eciToEcf(pv.position,gstime(date)));
      const elevation=radiansToDegrees(view.elevation);
      if(!Number.isFinite(elevation) || elevation<10 || !inSunlight(pv.position,date) ||
        direction(Body.Sun,t,site,false).altitude>-6){current=undefined;continue;}
      if(!current){
        current={start:t,end:t,max:elevation,bearing:radiansToDegrees(view.azimuth)};
        passes.push(current);
      }
      current.max=Math.max(current.max,elevation);
      current.end=t;
    }
    return passes;
  });
  readonly upcoming=computed(()=>this.passes().filter(p=>p.end>=this.time.now()));

  constructor() {
    effect(()=>{
      const object=this.object();
      this.alerts.satellite.set({
        place:this.time.place(),
        events:this.passes().map(p=>({
          title:'Passage potentiel · '+object.name,time:p.start,type:'satellite',link:'/satellites'
        }))
      });
    });
  }
  fetchIss(){
    void this.external.load(async (signal):Promise<Fix>=>{
      const data=await getJson(config.iss,signal);
      if(!record(data))throw new Error();
      const values=['latitude','longitude','altitude','velocity','timestamp'].map(k=>numeric(data[k]));
      const [lat,lng,altitude,velocity,t]=values;
      if(lat==null||lng==null||altitude==null||velocity==null||t==null||Math.abs(lat)>90||Math.abs(lng)>180)throw new Error();
      return {coord:[lat,lng],altitude,speed:velocity/3600,time:t*1000};
    });
  }
}

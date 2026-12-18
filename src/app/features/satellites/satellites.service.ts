import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Body } from 'astronomy-engine';
import { SatRec, degreesLat, degreesLong, eciToEcf, eciToGeodetic, ecfToLookAngles,
  gstime, jday, propagate, radiansToDegrees, sunPos, twoline2satrec } from 'satellite.js';
import { EphemerisService } from '../../core/luminaries.service';
import { direction } from '../../core/ephemeris';
import { dayMs, hour, minute, config } from '../../core/config';
import { getJson, numeric, record, Remote, stored, save } from '../../core/remote';
import type { Pair } from '../../shared/earth-map.component';
import { NotificationService } from '../notifications/notifications.service';

interface Orbit { epoch:number; satellite:SatRec; source:string }
interface Pass { start:number; end:number; max:number; bearing:number }
interface Fix { coord:Pair; altitude:number; speed:number; time:number }
export const objects = [{id:25544,name:'ISS'}, {id:48274,name:'Tiangong'}, {id:20580,name:'Hubble'}];

function parseTle(raw:string,id:number,source:string):Orbit {
  const lines=raw.trim().split(/\r?\n/).filter(l=>/^[12] /.test(l));
  if(lines.length!==2 || !lines[0].startsWith('1 ') || !lines[1].startsWith('2 ') ||
    lines.some(line=>line.length<69 || Number(line.slice(2,7))!==id ||
      [...line.slice(0,68)].reduce((n,c)=>n+(c==='-'?1:Number(c)||0),0)%10!==Number(line[68]))) throw new Error();
  const satellite=twoline2satrec(lines[0],lines[1]);
  const epoch=Math.round((satellite.jdsatepoch-2440587.5)*dayMs);
  if(!Number.isFinite(epoch) || Math.abs(Date.now()-epoch)>7*dayMs || !fix(satellite,Date.now())) throw new Error();
  return { epoch,satellite,source };
}
function fix(sat:SatRec,time:number):Fix|null {
  const date=new Date(time);
  const pv=propagate(sat,date);
  if(!pv)return null;
  const geo=eciToGeodetic(pv.position,gstime(date));
  const {x,y,z}=pv.velocity;
  const speed=Math.hypot(x,y,z);
  if(!Number.isFinite(geo.height+geo.latitude+geo.longitude+speed))return null;
  return {coord:[degreesLat(geo.latitude),degreesLong(geo.longitude)],altitude:geo.height,speed,time};
}
function inSunlight(p:{x:number;y:number;z:number},date:Date) {
  const [x,y,z]=sunPos(jday(date)).rsun;
  const dot=(x*p.x+y*p.y+z*p.z)/Math.hypot(x,y,z);
  return dot>=0 || p.x*p.x+p.y*p.y+p.z*p.z-dot*dot>6378.137**2;
}

@Injectable()
export class OrbitalTrack {
  readonly object=signal(objects[0]);
  readonly orbit=new Remote<Orbit>();
  at(time:number) {
    const orbit=this.orbit.data();
    if(!orbit || Math.abs(time-orbit.epoch)>7*dayMs)return null;
    return fix(orbit.satellite,time);
  }
  trace(start:number) {
    const path:Pair[]=[];
    if(!this.at(start))return path;
    for(let i=0;i<=100;i++){
      const position=this.at(start+i*minute);
      if(position)path.push(position.coord);
    }
    return path;
  }
  async load(object:typeof objects[number], manual?:string) {
    this.object.set(object);

    const key='tle.'+object.id;
    await this.orbit.load(async signal=>{
      if(manual) return parseTle(manual,object.id,'Saisie manuelle');
      const cache=stored(key);
      if(record(cache) && typeof cache['tle']==='string' && typeof cache['date']==='number' &&
        Date.now()-cache['date']<2*hour) {
        try { return parseTle(cache['tle'],object.id,'CelesTrak · cache'); }
        catch { /* Renew a damaged or expired cache entry. */ }
      }
      const response=await fetch(config.elements+'?CATNR='+object.id+'&FORMAT=TLE',{signal});
      if(!response.ok)throw new Error();
      const tle=await response.text();
      const orbit=parseTle(tle,object.id,'CelesTrak');
      save(key,{date:Date.now(),tle});
      return orbit;
    });
  }
}

@Injectable()
export class SatellitesService {
  private readonly core=inject(EphemerisService);
  private readonly alerts=inject(NotificationService);
  readonly time=this.core.time;
  private readonly track=new OrbitalTrack();
  readonly object=this.track.object;
  readonly orbit=this.track.orbit;
  readonly external=new Remote<Fix>();
  private readonly usable=computed(()=>{
    const orbit=this.orbit.data();
    return orbit && Math.abs(this.time.minute()-orbit.epoch)<=7*dayMs ? orbit : null;
  });
  readonly current=computed(()=>this.track.at(this.time.now()));
  readonly path=computed(()=>this.track.trace(this.time.minute()));
  load(object:typeof objects[number],manual?:string){
    this.external.clear();
    return this.track.load(object,manual);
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

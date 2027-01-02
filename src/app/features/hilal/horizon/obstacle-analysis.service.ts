import { identifier } from '../../../core/workspace';
import { Injectable, signal } from '@angular/core';
import { save, stored, record } from '../../../core/remote';
import type { Location } from '../../../models/astronomy.models';
import { azDiff, bearing, elevationAngle, locationKey } from './geodesy';

export interface ObstacleInput{
  name:string; azimuth:number; distance:number; width:number;
  mode:'angle'|'height'; value:number; base:number|null;
}
export interface Obstacle extends ObstacleInput{
  key:string;site:string;source:string;date:string;
}
export interface Obstruction extends Obstacle {angle:number|null}
const storage='hilal.horizon.objects.1';
function valid(v:ObstacleInput){
  return typeof v.name==='string'&&v.name.length<=100&&
    [v.azimuth,v.distance,v.width,v.value].every(Number.isFinite)&&v.azimuth>=0&&v.azimuth<360&&
    v.distance>=1&&v.distance<=100000&&v.width>0&&v.width<=180&&
    (v.base===null||Number.isFinite(v.base)&&v.base>=-500&&v.base<=9000)&&
    (v.mode==='angle'?v.value>=-15&&v.value<=89:v.mode==='height'&&v.value>0&&v.value<=1500);
}
function archived(v:unknown):v is Obstacle{
  if(!record(v))return false;
  const o=v as unknown as Obstacle;
  return valid(o)&&[o.key,o.site,o.date,o.source].every(s=>typeof s==='string');
}
@Injectable({providedIn:'root'})
export class ObstacleAnalysisService{
  private readonly initial=stored(storage);
  private readonly all=signal<Obstacle[]>(Array.isArray(this.initial)?this.initial.filter(archived):[]);
  readonly temporary=signal(false);
  readonly enabled=signal(true);
  readonly notice=signal('');
  items(site:Location){return this.all().filter(o=>o.site===locationKey(site));}
  private commit(items:Obstacle[]){
    this.all.set(items);this.temporary.set(!save(storage,items));
  }
  add(p:Location,o:ObstacleInput){
    if(!valid(o)||this.items(p).length>=200){this.notice.set('Invalid data');return false;}
    this.commit([...this.all(),{...o,key:identifier(),site:locationKey(p),source:'',date:new Date().toISOString()}]);
    this.notice.set('');return true;
  }
  remove(o:Obstacle){this.commit(this.all().filter(v=>v.key!==o.key));}
  resolve(site:Location,observer:number|null,eye:number):Obstruction[]{
    return this.items(site).map(o=>({...o,angle:o.mode==='angle'?o.value:
      o.base===null?elevationAngle(o.distance,o.value,eye):
      observer===null?null:elevationAngle(o.distance,o.base+o.value,observer)}));
  }
  highest(items:Obstruction[],azimuth:number){
    let top:Obstruction|null=null,missing=false;
    for(const item of items){
      if(Math.abs(azDiff(azimuth,item.azimuth))>item.width/2)continue;
      if(item.angle===null){missing=true;continue;}
      if(!top||item.angle>top.angle!)top=item;
    }
    return {top,missing};
  }
  async importPoints(site:Location,file?:File){
    if(!file)return;
    try{
      if(file.size>2_000_000)throw new Error();
      const data:unknown=JSON.parse(await file.text());
      if(!record(data)||data['type']!=='FeatureCollection'||!Array.isArray(data['features'])||data['features'].length>5000)throw new Error();
      const points:Obstacle[]=[];
      for(const feature of data['features']){
        if(!record(feature))continue;
        const g=feature['geometry'],p=feature['properties'];
        if(!record(g)||g['type']!=='Point'||!record(p)||!Array.isArray(g['coordinates']))continue;
        const [lon,lat]=g['coordinates'],source=p['source'],date=p['date'];
        if(!Number.isFinite(lon)||Math.abs(lon)>180||!Number.isFinite(lat)||Math.abs(lat)>90||
          typeof source!=='string'||!source.trim()||source.length>250||typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||
          !Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)continue;
        const {distance,azimuth}=bearing(site,lat,lon);
        const height=p['height'],base=p['ele'],width=p['width'];
        if(typeof height!=='number'||typeof base!=='number'||typeof width!=='number'||width<=0||width>5000)continue;
        const o:ObstacleInput={name:String(p['name']??p['building']??'').slice(0,100),mode:'height',value:height,base,
          distance,azimuth,width:2*Math.atan2(width/2,distance)*180/Math.PI};
        if(!valid(o))continue;
        const id=[locationKey(site),lon,lat,source,date].join('|');
        if(!points.some(point=>point.key===id))points.push({...o,key:id,site:locationKey(site),source,date});
      }
      const fresh=points.filter(p=>!this.all().some(o=>o.key===p.key)).slice(0,200-this.items(site).length);
      if(fresh.length)this.commit([...this.all(),...fresh]);
      this.notice.set(fresh.length+' / '+data['features'].length);
    }catch{this.notice.set('Invalid data');}
  }
}

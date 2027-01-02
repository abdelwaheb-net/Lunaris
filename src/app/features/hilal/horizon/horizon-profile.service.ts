import { Injectable, inject, signal } from '@angular/core';
import type { Location } from '../../../models/astronomy.models';
import { elevationAngle, wrap } from './geodesy';
import { Scan, TerrainElevationService } from './terrain-elevation.service';
import { ObstacleAnalysisService, Obstruction } from './obstacle-analysis.service';

export interface Summit{distance:number; elevation:number; angle:number; azimuth:number}
export interface Ray{azimuth:number; peak:Summit|null; complete:boolean}
export interface Profile {
  site:Location; scan:Scan|null; ground:number|null; observer:number|null; eye:number;
  rays:Ray[]; objects:Obstruction[]; enabled:boolean; coverage:number;
  highest:Summit|null; lowest:Summit|null; openings:Ray[];
}
export interface HorizonLine{
  ray:Ray;obstacle:Obstruction|null;terrain:number|null;artificial:number|null;mask:number|null;complete:boolean;
}
const directions=Array.from({length:360},(_,i)=>i);
@Injectable({providedIn:'root'})
export class HorizonProfileService{
  readonly dem=inject(TerrainElevationService);
  readonly obstacles=inject(ObstacleAnalysisService);
  readonly eye=signal(1.6);
  private readonly cache=new WeakMap<Scan,{observer:number;rays:Ray[]}>();
  private terrain(scan:Scan,observer:number){
    const entry=this.cache.get(scan);
    if(entry&&entry.observer===observer)return entry.rays;
    const rays=scan.heights.map((row,azimuth):Ray=>{
      let peak:Summit|null=null,complete=true;
      for(let i=0;i<row.length;i++){
        const elevation=row[i],distance=scan.distances[i];
        if(!Number.isFinite(elevation)){complete=false;continue;}
        const angle=elevationAngle(distance,elevation,observer);
        if(!peak||angle>peak.angle)peak={azimuth,distance,elevation,angle};
      }
      return {azimuth,peak,complete};
    });
    this.cache.set(scan,{observer,rays});return rays;
  }
  build(site:Location):Profile{
    const scan=this.dem.scan(site),ground=site.elevation??scan?.origin??null,eye=this.eye();
    const observer=ground===null?null:ground+eye;
    const rays=scan&&observer!==null?this.terrain(scan,observer):
      directions.map((azimuth):Ray=>({azimuth,peak:null,complete:false}));
    const objects=this.obstacles.resolve(site,observer,eye),enabled=this.obstacles.enabled();
    const peaks=rays.flatMap(r=>r.peak?[r.peak]:[]).sort((a,b)=>a.angle-b.angle);
    const p:Profile={site,scan,observer,ground,eye,rays,objects,enabled,coverage:rays.filter(r=>r.complete).length,
      highest:peaks.at(-1)??null,lowest:rays.some(r=>r.complete)?peaks.find(r=>rays[r.azimuth].complete)??null:null,openings:[]};
    const ranked=rays.map(r=>this.line(p,r.azimuth)).filter(r=>r.complete).sort((a,b)=>a.mask!-b.mask!);
    for(const item of ranked){
      if(p.openings.every(r=>Math.abs(wrap(r.azimuth-item.ray.azimuth+180)-180)>=30))p.openings.push(item.ray);
      if(p.openings.length===3)break;
    }
    return p;
  }
  line(p:Profile,azimuth:number):HorizonLine{
    const ray=p.rays[Math.round(wrap(azimuth))%360],terrain=ray.peak?.angle??null;
    const {top,missing}=this.obstacles.highest(p.enabled?p.objects:[],azimuth);
    const artificial=top?.angle??null;
    const mask=terrain==null?artificial:artificial==null?terrain:Math.max(terrain,artificial);
    return {ray,terrain,artificial,mask,obstacle:top,complete:ray.complete&&!missing};
  }
}

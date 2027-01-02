import { Injectable, inject } from '@angular/core';
import type { Geometry } from '../visibility-models';
import { HorizonProfileService, Profile } from './horizon-profile.service';

@Injectable({providedIn:'root'})
export class HorizonVisibilityService{
  readonly profiles=inject(HorizonProfileService);
  relative(profile:Profile,altitude:number,azimuth:number){
    const line=this.profiles.line(profile,azimuth);
    const clearance=line.mask===null?null:altitude-line.mask;
    const status=clearance!==null&&clearance<=0?'Potentially obstructed':
      clearance!==null&&line.complete?'Above sampled horizon':'Insufficient data';
    return {...line,altitude,azimuth,clearance,status,
      aboveTerrain:line.terrain===null?null:altitude-line.terrain,
      aboveObstacle:line.artificial===null?null:altitude-line.artificial};
  }
  at(p:Profile,g:Geometry|null){
    if(!g)return null;
    return {time:g.time,moon:this.relative(p,g.altitude,g.azimuth),sun:this.relative(p,g.sunAltitude,g.sunAzimuth)};
  }
}

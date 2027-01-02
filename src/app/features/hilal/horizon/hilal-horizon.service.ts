import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { geometry } from '../crescent';
import { Observer } from 'astronomy-engine';
import { HorizonVisibilityService } from './horizon-visibility.service';
import { locationKey, wrap } from './geodesy';

@Injectable({providedIn:'root'})
export class HilalHorizonService{
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;readonly l=this.ui.label;
  readonly visibility=inject(HorizonVisibilityService);
  readonly profiles=this.visibility.profiles;
  readonly dem=this.profiles.dem;readonly obstacles=this.profiles.obstacles;
  readonly profile=computed(()=>this.profiles.build(this.h.site()));
  private readonly position=computed(()=>locationKey(this.h.site()));
  readonly direction=linkedSignal<number|null>(()=>{this.position();return null;});
  readonly terrainVisible=signal(true);
  readonly geometry=computed(()=>{
    const site=this.h.site();
    try{return geometry(this.h.simulationTime(),new Observer(site.latitude,site.longitude,site.elevation??0));}
    catch{return null;}
  });
  readonly now=computed(()=>this.visibility.at(this.profile(),this.geometry()));
  readonly sunset=computed(()=>this.visibility.at(this.profile(),this.h.forecast().dusk));
  readonly best=computed(()=>this.visibility.at(this.profile(),this.h.forecast().best));
  readonly azimuth=computed(()=>this.direction()??this.now()?.moon.azimuth??270);
  readonly line=computed(()=>this.profiles.line(this.profile(),this.azimuth()));
  readonly status=computed(()=>this.dem.state(this.h.site()));
  aim(az:number){if(Number.isFinite(az))this.direction.set(wrap(az));}
  range(value:number){if([4,12,32].includes(value))this.dem.range.set(value);}
  eye(value:number){if(Number.isFinite(value)&&value>=0&&value<=500)this.profiles.eye.set(value);}
  load(){void this.dem.load(this.h.site(),!!this.profile().scan);}
  adopt(){
    const elevation=this.profile().scan?.origin;if(elevation==null)return;
    const time=this.h.simulationTime();
    this.h.site.set({...this.h.site(),elevation});this.h.simulationTime.set(time);
  }
  stamp(at:number){return new Date(at).toLocaleString(this.ui.locale(),{timeZone:'UTC',calendar:'gregory'})+' UTC';}
}

import { Injectable, computed, inject } from '@angular/core';
import { HilalHorizonService } from '../horizon/hilal-horizon.service';
import { lunarFrame, LunarFrame } from '../simulation';
import { rad } from '../studio/hilal-vision';
import { opportunity } from '../crescent';

@Injectable({providedIn:'root'})
export class PhotographyPlannerService{
  readonly horizon=inject(HilalHorizonService);
  readonly h=this.horizon.h;
  readonly frame=computed(()=>lunarFrame(this.h.simulationTime(),this.h.site()));
  readonly window=computed(()=>{
    const e=this.h.forecast();
    return opportunity(e,this.h.model())&&e.best&&e.moonset!==null&&e.best.time<e.moonset?
      {start:e.best.time,end:e.moonset}:null;
  });
  // Apparent motion relative to a fixed terrestrial tripod. A short time step
  // preserves topocentric motion, including the azimuth wrap at north.
  motion(f:LunarFrame,next:LunarFrame|null){
    if(!next)return null;
    const a=f.altitude*rad,b=next.altitude*rad;
    const d=Math.sin((a-b)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin((f.azimuth-next.azimuth)*rad/2)**2;
    return 2*Math.asin(Math.sqrt(Math.min(1,d)))/rad*3600;
  }
  readonly next=computed(()=>lunarFrame(this.h.simulationTime()+1000,this.h.site()));
  readonly speed=computed(()=>{
    const f=this.frame();
    return f?this.motion(f,this.next()):null;
  });
}

import { Injectable } from '@angular/core';
import { Setup } from './camera-configuration.service';
import { Optics } from './lens-calculation.service';
import { Air, clamp } from '../studio/hilal-vision';
import type { SensorAnalysisService } from './sensor-analysis.service';

export const recipes=[
  {label:'Bright crescent',iso:100,seconds:1/250,n:8,k:5400},
  {label:'Thin crescent',iso:800,seconds:1/100,n:5.6,k:4700},
  {label:'Twilight photo',iso:400,seconds:1/80,n:5.6,k:4500},
  {label:'Telephoto',iso:800,seconds:1/500,n:6.3,k:5200},
  {label:'Telescope',iso:1600,seconds:1/250,n:8,k:5000}
];

@Injectable({providedIn:'root'})
export class ExposureSimulationService{
  simulate(s:Setup,o:Optics,analysis:ReturnType<SensorAnalysisService['measure']>,air:Air,speed:number|null,alt:number){
    const e=s.exposure;
    const ev100=Math.log2(o.aperture**2/e.seconds)-Math.log2(e.iso/100);
    const relative=10-ev100+e.ev;
    const trail=speed===null?null:speed*e.seconds;
    const limit=speed!==null&&speed>0?1/speed:null;
    const blur=Math.hypot(analysis.airy/2,analysis.defocus,e.seeing/o.scaleX);
    const haze=clamp((air.mist+e.humidity*.24)/100);
    const veil=Math.exp(-(.48*haze+.008*air.dust)*(1+Math.exp(-Math.max(0,alt)/8)));
    const transparency=air.transparency/100*(1-air.cloud/100)**1.55*veil;
    // Display proxies only. No claim about full well capacity, read noise or calibrated radiance.
    const grain=clamp(Math.sqrt(e.iso/400)*4*Math.sqrt(.004/o.pitchX)*2**clamp(-relative/4,-1,2),.1,68);
    return {ev100,relative,gain:2**clamp(relative/2.2,-8,6),grain,blur,trail,limit,transparency,
      haze,sharp:analysis.sampled&&analysis.resolved&&analysis.width>blur&&trail!==null&&analysis.width>trail};
  }
}

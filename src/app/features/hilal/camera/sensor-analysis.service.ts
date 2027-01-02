import { Injectable } from '@angular/core';
import { LunarFrame } from '../simulation';
import { rad } from '../studio/hilal-vision';
import { Optics } from './lens-calculation.service';

@Injectable({providedIn:'root'})
export class SensorAnalysisService{
  measure(o:Optics,frame:LunarFrame){
    const diameter=2*o.focal*Math.tan(frame.diameter*rad/120);
    const diskX=diameter/o.pitchX,diskY=diameter/o.pitchY;
    const width=diskX*frame.fraction;
    const rayleigh=1.22*.00055/o.pupil/rad*3600;
    const airy=2.44*.00055*o.aperture/o.pitchX;
    return {diskX,diskY,width,rayleigh,airy,defocus:o.defocus/o.pitchX,
      sampled:Math.min(diskX,diskY)*frame.fraction>=2,
      resolved:frame.illuminatedWidth*60>=rayleigh};
  }
}

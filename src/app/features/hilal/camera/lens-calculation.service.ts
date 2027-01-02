import { Injectable } from '@angular/core';
import { Setup } from './camera-configuration.service';
import { rad } from '../studio/hilal-vision';

@Injectable({providedIn:'root'})
export class LensCalculationService{
  calculate(s:Setup){
    const {sensor:c,lens:l}=s;
    const ratio=[c.mmX/c.mmY,1.5,4/3,16/9,1,9/16][s.aspect];
    const pitchX=c.mmX/c.nx,pitchY=c.mmY/c.ny;
    const nx=Math.max(1,Math.round(Math.min(c.mmX,c.mmY*ratio)/pitchX/s.crop));
    const ny=Math.max(1,Math.round(Math.min(c.mmY,c.mmX/ratio)/pitchY/s.crop));
    const width=nx*pitchX,height=ny*pitchY,diagonal=Math.hypot(width,height);
    const crop=Math.hypot(36,24)/diagonal;
    const factor=l.converter*l.multiplier,focal=l.focal*factor,aperture=l.aperture*factor;
    const field=(mm:number)=>2*Math.atan(mm/(2*focal))/rad;
    const scale=(pitch:number)=>2*Math.atan(pitch/(2*focal))/rad*3600;
    const pupil=l.focal/l.aperture;
    // Thin lens defocus circle on the sensor for a subject at infinity.
    const defocus=l.focus?pupil*focal/(1000*l.focus-focal):0;
    return {width,height,diagonal,nx,ny,crop,focal,aperture,pupil,defocus,pitchX,pitchY,
      equivalent:focal*crop,h:field(width),v:field(height),d:field(diagonal),scaleX:scale(pitchX),scaleY:scale(pitchY)};
  }
}
export type Optics=ReturnType<LensCalculationService['calculate']>;

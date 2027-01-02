import { Injectable } from '@angular/core';
import { LunarFrame } from '../simulation';
import { clamp, projection, rad, wrap } from '../studio/hilal-vision';
import { Optics } from './lens-calculation.service';

export interface Aim{az:number|null;alt:number|null;roll:number}

@Injectable({providedIn:'root'})
export class FieldOfViewService{
  project(f:LunarFrame,o:Optics,aim:Aim){
    const az=aim.az??f.azimuth,alt=clamp(aim.alt??f.altitude,-89.99999,89.99999);
    const w=o.nx,h=o.height/o.pitchX;
    const p=projection(f,w,h,o.h,0,az,alt);
    const a=aim.roll*rad,c=Math.cos(a),s=Math.sin(a);
    // Rotate in the physical focal plane, then convert to sensor coordinates.
    const at=(longitude:number,latitude:number,diameter:number)=>{
      const point=p.point(longitude,latitude,diameter);
      if(!point)return null;
      const dx=point.x-w/2,dy=point.y-h/2;
      const x=w/2+c*dx-s*dy,y=(h/2+s*dx+c*dy)*o.pitchX/o.pitchY;
      const rx=point.radius*Math.hypot(1,(x-w/2)/p.f);
      const ry=point.radius*Math.hypot(1,(y-o.ny/2)*o.pitchY/o.pitchX/p.f)*o.pitchX/o.pitchY;
      return {x,y,rx,ry,inside:x+rx>=0&&x-rx<=w&&y+ry>=0&&y-ry<=o.ny};
    };
    const moon=at(f.azimuth,f.altitude,f.diameter);
    const sun=at(f.solarAzimuth,f.solarAltitude,f.solarDiameter);
    return {moon,sun,az,alt,roll:aim.roll,fov:o.h,framed:!!moon?.inside};
  }
  pan(az:number,alt:number,roll:number,dx:number,dy:number,field:number){
    const a=roll*rad,t=2*Math.tan(field*rad/2);
    const x=(dx*Math.cos(a)+dy*Math.sin(a))*t,y=(dy*Math.cos(a)-dx*Math.sin(a))*t;
    return {az:wrap(az-Math.atan2(x,Math.max(.001,Math.cos(alt*rad)))/rad),
      alt:clamp(alt+Math.atan(y)/rad,-89.99,89.99)};
  }
}

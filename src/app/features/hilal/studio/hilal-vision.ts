import { computed, Injectable, signal } from '@angular/core';
import { modes, LunarFrame } from '../simulation';

export const rad=Math.PI/180;
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const wrap=(v:number)=>(v%360+360)%360;
export const layers=[
  ['transparency','Direct sky transparency',95],['cloud','Cloud cover',8],['mist','Haze',10],
  ['dust','Dust',5],['pollution','Light pollution',8],['sky','Sky brightness',50],['glow','Sunset glow',65]
] as const;
export type AirKey=typeof layers[number][0];
export type Air=Record<AirKey,number>;
export function defaults():Air{
  return Object.fromEntries(layers.map(([k,,v])=>[k,v])) as Air;
}

// Instrument assumptions and artistic controls never enter visibility-model inputs.
@Injectable({providedIn:'root'})
export class HilalVision {
  readonly modes=modes;
  readonly mode=signal(0);
  readonly binoculars=signal(8);
  readonly telescope=signal(45);
  readonly inverted=signal(true);
  readonly focal=signal(600);
  readonly exposure=signal(0);
  readonly contrast=signal(100);
  readonly brightness=signal(100);
  readonly earthshine=signal(true);
  readonly guides=signal(true);
  readonly air=signal(defaults());
  readonly layers=layers;
  readonly horizontal=computed(()=>{
    switch(this.mode()){
      case 1:return 52/this.binoculars();
      case 2:return 50/this.telescope();
      case 3:return 2*Math.atan(18/this.focal())/rad;
      default:return 64;
    }
  });
  readonly filter=computed(()=>'brightness('+this.brightness()/100*2**this.exposure()+') contrast('+this.contrast()+'%)');
  adjust(key:AirKey,value:number){this.air.update(a=>({...a,[key]:value}));}
  reset(){
    this.brightness.set(100);this.contrast.set(100);this.exposure.set(0);this.earthshine.set(true);
    this.binoculars.set(8);this.telescope.set(45);this.focal.set(600);this.inverted.set(true);
  }
}

// Rectilinear camera, increasing azimuth to the right. Altitude is apparent
// above the local astronomical horizon. Field refers to the frame or eyepiece,
// not the browser viewport. Project the Sun and Moon in this same basis.
export function projection(frame:LunarFrame,w:number,h:number,field:number,mode:number,bearing:number|null,pitch?:number){
  const round=mode===1||mode===2,photo=mode===3;
  const width=round?Math.min(w,h)*.9:photo?Math.min(w,h*1.5)*.9:w;
  const height=round?width:photo?width/1.5:h;
  const f=width/(2*Math.tan(field*rad/2));
  const az=mode===0&&bearing!==null?bearing:frame.azimuth;
  const horizonFocus=Math.atan(.31*h/f)/rad;
  const aim=frame.altitude>27?frame.altitude:
    Math.max(frame.altitude-horizonFocus,Math.min(20,Math.max(horizonFocus,frame.altitude*.62)));
  const elevation=(pitch??(mode===0?aim:Math.max(0,frame.altitude)))*rad;
  const s=Math.sin(elevation),c=Math.cos(elevation);
  const horizon=h/2+f*Math.tan(elevation);
  function point(azimuth:number,altitude:number,diameter:number){
    const a=(azimuth-az)*rad,b=altitude*rad;
    const z=s*Math.sin(b)+c*Math.cos(b)*Math.cos(a);
    if(z<=.03)return null;
    const x=w/2+f*Math.cos(b)*Math.sin(a)/z;
    const y=h/2-f*(c*Math.sin(b)-s*Math.cos(b)*Math.cos(a))/z;
    const radius=f*Math.tan(diameter*rad/120)/z;
    // Differential of the projection along local right and down. This
    // keeps the cusp axis aligned with the local vertical even while panning.
    const u=(x-w/2)/f,v=(y-h/2)/f;
    const rightZ=-c*Math.sin(a),downZ=c*Math.sin(b)*Math.cos(a)-s*Math.cos(b);
    const transform='matrix('+[
      Math.cos(a)-u*rightZ,-s*Math.sin(a)-v*rightZ,
      Math.sin(b)*Math.sin(a)-u*downZ,z-v*downZ
    ].join(',')+')';
    return {x,y,radius,transform};
  }
  const moon=point(frame.azimuth,frame.altitude,frame.diameter);
  const sun=point(frame.solarAzimuth,frame.solarAltitude,frame.solarDiameter);
  const inside=(p:typeof moon)=>p&&Math.abs(p.x-w/2)<width/2+p.radius&&Math.abs(p.y-h/2)<height/2+p.radius;
  const clip=round?'circle('+width/2+'px at center)':photo?'inset('+(h-height)/2+'px '+(w-width)/2+'px)':'none';
  return {w,h,f,az,elevation,width,height,horizon,round,photo,moon:inside(moon)?moon:null,sun,clip,point};
}
export type Projection=ReturnType<typeof projection>;

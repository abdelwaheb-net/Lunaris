import type { Location } from '../../../models/astronomy.models';

export type Point=[number,number];
export const R=6371008.8;
export const rad=Math.PI/180;
export const wrap=(v:number)=>((v%360)+360)%360;
export const azDiff=(a:number,b:number)=>wrap(a-b+180)-180;
export const locationKey=(p:Location)=>p.latitude+'/'+p.longitude;
export function destination(p:Location,azimuth:number,distance:number):Point{
  const a=p.latitude*rad,b=azimuth*rad,d=distance/R;
  const lat=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(b));
  const lon=p.longitude+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(lat))/rad;
  return [lat/rad,wrap(lon+180)-180];
}
export function bearing(p:Location,lat:number,lon:number){
  const a=p.latitude*rad,b=lat*rad,d=(lon-p.longitude)*rad;
  const k=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(d/2)**2;
  return {distance:2*R*Math.asin(Math.sqrt(Math.min(1,k))),
    azimuth:wrap(Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))/rad)};
}
// Local tangent frame. Ground distances are spherical arc lengths, not slant ranges.
export function tangent(distance:number,height:number,observer:number){
  const a=distance/R;
  return {forward:(R+height)*Math.sin(a),up:height-observer-2*(R+height)*Math.sin(a/2)**2};
}
export function elevationAngle(distance:number,height:number,observer:number){
  const t=tangent(distance,height,observer);
  return Math.atan2(t.up,t.forward)/rad;
}

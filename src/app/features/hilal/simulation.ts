import { Temporal } from '@js-temporal/polyfill';
import { AstroTime, Vector, Body, Equator, KM_PER_AU, Observer, RotateVector, RotationAxis, Rotation_EQJ_EQD, SiderealTime } from 'astronomy-engine';
import { Vector3 } from 'three';
import { hour } from '../../core/config';
import { direction, lunarLight } from '../../core/ephemeris';
import { Location } from '../../models/astronomy.models';
import { cycleAt, geometry } from './crescent';

const rad=Math.PI/180;
const vector=({x,y,z}:{x:number;y:number;z:number})=>new Vector3(x,y,z);
const bearing=(x:number,y:number)=>Math.hypot(x,y)<1e-10?null:(Math.atan2(x,y)/rad+360)%360;

// All vectors are equatorial of date before projection. Camera +Y is local up,
// +X right on the sky, +Z from the lunar centre toward the observer.
export function lunarFrame(time:number,place:Location){
  try {
    const date=new Date(time), site=new Observer(place.latitude,place.longitude,place.elevation??0);
    const g=geometry(time,site);
    const moon=Equator(Body.Moon,date,site,true,true);
    const sun=Equator(Body.Sun,date,site,true,true);
    const m=vector(moon.vec), z=m.clone().normalize().negate();
    const lat=place.latitude*rad, meridian=(SiderealTime(date)*15+place.longitude)*rad;
    const zenith=new Vector3(Math.cos(lat)*Math.cos(meridian),Math.cos(lat)*Math.sin(meridian),Math.sin(lat));
    const x=zenith.cross(z);
    const singular=x.lengthSq()<1e-16;
    if(singular)x.set(Math.sin(moon.ra*15*rad),-Math.cos(moon.ra*15*rad),0);
    x.normalize();
    const y=z.clone().cross(x);
    const project=(v:Vector3)=>new Vector3(v.dot(x),v.dot(y),v.dot(z));
    const light=vector(sun.vec).sub(m).normalize();
    const source=project(light);
    const east=new Vector3(-Math.sin(moon.ra*15*rad),Math.cos(moon.ra*15*rad),0);
    const north=east.clone().cross(z);
    const positionAngle=bearing(light.dot(east),light.dot(north));
    const tilt=singular?null:bearing(source.x,source.y);
    const fraction=Math.max(0,Math.min(1,(1+source.z)/2));
    const diameter=120*Math.asin(1737.4/(moon.dist*KM_PER_AU))/rad;
    // IAU orientation of the lunar prime meridian, including libration.
    const axis=RotationAxis(Body.Moon,date);
    const eqd=Rotation_EQJ_EQD(date);
    const pole=project(vector(RotateVector(eqd,axis.north))).normalize();
    const ra=axis.ra*15*rad;
    const node=project(vector(RotateVector(eqd,new Vector(-Math.sin(ra),Math.cos(ra),0,new AstroTime(date)))));
    const prime=node.applyAxisAngle(pole,axis.spin*rad).normalize();
    const cycle=cycleAt(time);
    const phase=lunarLight(date).phase;
    const sky=direction(Body.Sun,time,site);
    return {...g,source,prime,pole,tilt,positionAngle,diameter,fraction,phase,
      illuminatedWidth:diameter*fraction,age:cycle?(time-cycle[0])/hour:null,solarAltitude:sky.altitude};
  }catch{return null;}
}
export type LunarFrame=NonNullable<ReturnType<typeof lunarFrame>>;
export const modes=['Unaided eye','Binoculars','Telescope','Camera'] as const;
export const atmospheres=['Clear sky','Thin clouds','Heavy clouds','Haze','Dust','Light pollution'] as const;
export function atLocal(date:string,clock:string,timezone:string){
  try{return Temporal.PlainDateTime.from(date+'T'+clock).toZonedDateTime(timezone,{disambiguation:'reject'}).epochMilliseconds;}
  catch{return null;}
}

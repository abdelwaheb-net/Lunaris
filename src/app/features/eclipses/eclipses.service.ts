import { Injectable } from '@angular/core';
import { Body, GeoVector, KM_PER_AU, RotateVector, Rotation_EQJ_EQD, SiderealTime } from 'astronomy-engine';
import type { MapPoint } from '../../shared/earth-map.component';
import type { Eclipse } from '../../core/eclipse-calculations.service';
import type { Location } from '../../models/astronomy.models';

type V=[number,number,number];
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const length=(v:V)=>Math.hypot(...v);
const scale=(v:V,n:number):V=>[v[0]*n,v[1]*n,v[2]*n];
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit=(v:V)=>scale(v,1/length(v));
const R=6378.137, sunRadius=695700, moonRadius=1737.4;
const radians=Math.PI/180;

// Illustrative spherical Earth. Exact calendar contacts are computed separately.
function geometry(ms:number) {
  const date=new Date(ms), rotation=Rotation_EQJ_EQD(date);
  const angle=SiderealTime(date)*15;
  const vector=(body:Body):V=>{
    const {x,y,z}=RotateVector(rotation,GeoVector(body,date,true));
    return scale([x,y,z],KM_PER_AU);
  };
  const observer=(lat:number,lon:number):V=>{
    const h=(lon+angle)*radians, c=Math.cos(lat*radians);
    return scale([c*Math.cos(h),c*Math.sin(h),Math.sin(lat*radians)],R);
  };
  return {sun:vector(Body.Sun),moon:vector(Body.Moon),observer};
}

@Injectable()
export class EclipseViewService {
  coverage(event:Eclipse,place:Location) {
    const {sun,moon,observer}=geometry(event.peak);
    const points:MapPoint[]=[];
    for(let lat=-80;lat<=80;lat+=5) for(let lon=-180;lon<180;lon+=5) {
      const eye=observer(lat,lon), m=sub(moon,eye);
      if(dot(m,eye)<0)continue;
      if(event.solar) {
        const s=sub(sun,eye);
        const limit=Math.asin(sunRadius/length(s))+Math.asin(moonRadius/length(m));
        if (dot(eye,s)<0 || dot(unit(m),unit(s))<Math.cos(limit)) continue;
      }
      points.push({coordinates:[lat,lon],name:'Zone indicative au maximum',color:event.solar?'#e28511':'#6861d9',radius:2.4});
    }
    points.push({coordinates:[place.latitude,place.longitude],name:place.city,color:'#e22458',radius:7});
    return points;
  }

  diagram(event:Eclipse,ms:number,place:Location) {
    const {sun,moon,observer}=geometry(ms);
    const eye=observer(place.latitude,place.longitude);
    const center=unit(event.solar ? sub(sun,eye) : scale(sun,-1));
    const east=unit([-center[1],center[0],0]);
    const north:V=[-center[2]*east[1],center[2]*east[0],center[0]*east[1]-center[1]*east[0]];
    const m=event.solar?sub(moon,eye):moon;
    const size=length(m);
    const umbra=R-(sunRadius-R)*size/length(sun);
    const penumbra=R+(sunRadius+R)*size/length(sun);
    const factor=event.solar?57/(sunRadius/length(sub(sun,eye))):72/(penumbra/size);
    return {
      x:-dot(unit(m),east)*factor, y:-dot(unit(m),north)*factor,
      r:moonRadius/size*factor, primary:event.solar?57:umbra/size*factor,
      above:dot(eye,sub(event.solar?sun:moon,eye))>0
    };
  }
}

import { Injectable } from '@angular/core';
import { Body, HelioVector, KM_PER_AU, RotateVector, Rotation_EQJ_ECL } from 'astronomy-engine';
import { dayMs } from '../../core/config';
import { ScientificResult, sources } from '../../core/science-data';
import { worlds } from '../planetarium/planetarium.service';

const tau=2*Math.PI;
const wrap=(angle:number)=>((angle%tau)+tau)%tau;
const motion=(radius:number)=>tau/(365.2568983*radius**1.5);
// JPL approximate positions, table 1, semi-major axes at epoch J2000. Earth uses the EMB.
const axes=new Map([
  [Body.Mercury,.38709927],[Body.Venus,.72333566],[Body.Earth,1.00000261],[Body.Mars,1.52371034],
  [Body.Jupiter,5.202887],[Body.Saturn,9.53667594],[Body.Uranus,19.18916464],[Body.Neptune,30.06992276]
]);
export const destinations=worlds.map(p=>({...p,r:axes.get(p.id)!}));
type Planet=typeof destinations[number];

export class LaunchWindowCalculator {
  private longitude(planet:Planet,time:number){
    const v=RotateVector(Rotation_EQJ_ECL(),HelioVector(planet.id,new Date(time)));
    return Math.atan2(v.y,v.x);
  }
  align(from:Planet,to:Planet,start:number,duration:number){
    const delta=motion(to.r)-motion(from.r);
    const initial=this.longitude(to,start)-this.longitude(from,start);
    const phase=wrap(Math.PI-motion(to.r)*duration);
    const synodic=tau/Math.abs(delta);
    const days=wrap((phase-initial)*Math.sign(delta))/Math.abs(delta);
    const launches=[0,1,2].map(i=>Math.round(start+(days+i*synodic)*dayMs));
    return {phase,launches,synodic};
  }
}

@Injectable({providedIn:'root'})
export class OrbitalTransferEngine {
  private readonly windows=new LaunchWindowCalculator();
  calculate(from:Planet,to:Planet,start:number){
    if(from.id===to.id||!Number.isFinite(start))return null;
    const a=(from.r+to.r)/2;
    const duration=Math.PI/motion(a);
    const alignment=this.windows.align(from,to,start,duration);
    // Signed eccentricity lets E=0 represent the departure apsis for both directions.
    const e=(to.r-from.r)/(to.r+from.r);
    const coordinate=(E:number)=>({x:a*(Math.cos(E)-e),y:a*Math.sqrt(1-e*e)*Math.sin(E)});
    const orbit=(planet:Planet,angle:number)=>({x:planet.r*Math.cos(angle),y:planet.r*Math.sin(angle)});
    const path=Array.from({length:161},(_,i)=>coordinate(Math.PI*i/160));
    const position=(fraction:number)=>{
      const mean=Math.PI*fraction;
      let E=mean,lo=0,hi=Math.PI;
      for(let i=0;i<44;i++){
        if(E-e*Math.sin(E)<mean)lo=E;else hi=E;
        E=(lo+hi)/2;
      }
      return {ship:coordinate(E),origin:orbit(from,motion(from.r)*duration*fraction),
        target:orbit(to,alignment.phase+motion(to.r)*duration*fraction)};
    };
    const impulse=(r:number)=>motion(r)*r*KM_PER_AU/86400*Math.abs(Math.sqrt(2-r/a)-1);
    const trace:ScientificResult<number>={
      value:duration,kind:'simulation',instant:Date.now(),unit:'jours',status:'available',precision:'Affichage à 0,1 j',
      source:sources.transfer.name+' · JPL · Astronomy Engine',method:'Demi-période de l’ellipse de Hohmann',
      uncertainty:'Écart aux éphémérides réelles non borné'
    };
    return {...alignment,from,to,duration,trace,path,position,extent:Math.max(from.r,to.r),departureDelta:impulse(from.r),c3:impulse(from.r)**2,deltaV:impulse(from.r)+impulse(to.r)};
  }
}
export type Transfer=NonNullable<ReturnType<OrbitalTransferEngine['calculate']>>;

import { Injectable, signal } from '@angular/core';
import { KM_PER_AU } from 'astronomy-engine';
import { dayMs } from '../../core/config';
import { record, save, stored } from '../../core/remote';
import { exportJson } from '../../core/research-state';
import { archive } from '../defense/esa';

export interface Flight {
  name:string;departure:number;days:number;c3:number|null;delta:number;basis:string;source:string;created:number;
}
function history():Flight[]{
  const list=stored('flights6');
  return Array.isArray(list)?list.filter(v=>record(v)&&typeof v['name']==='string'&&typeof v['basis']==='string'&&
    typeof v['source']==='string'&&typeof v['departure']==='number'&&Number.isFinite(new Date(v['departure']).getTime())&&
    typeof v['days']==='number'&&typeof v['delta']==='number'&&(v['c3']===null||typeof v['c3']==='number')).slice(0,24):[];
}
@Injectable({providedIn:'root'})
export class MissionStudies{
  readonly flights=signal(history());
  readonly temporary=signal(false);
  add(f:Flight){
    const list=[f,...this.flights()].slice(0,24);
    this.flights.set(list);this.temporary.set(!save('flights6',list));
  }
  download(){exportJson('lunaris-transferts',this.flights());}
}
const asteroids=archive.flatMap(item=>item.orbit&&item.kind==='Astéroïde'?[{
  name:item.name+' · périhélie',radius:item.orbit.a*(1-item.orbit.e)*KM_PER_AU,
  source:'https://neo.ssa.esa.int/computer-access',basis:'ESA NEOCC · q = a(1−e), époque MJD '+item.orbit.epoch
}]:[]);
export const specials=[
  {name:'Lune',radius:384400,source:'https://science.nasa.gov/moon/by-the-numbers/',basis:'Distance Terre–Lune moyenne'},
  {name:'1P/Halley · périhélie',radius:.587*KM_PER_AU,source:'https://nssdc.gsfc.nasa.gov/planetary/factsheet/cometfact.html',basis:'NASA · q = 0,587 ua'},
  ...asteroids
];
export function radialStudy(index:number,altitude:number,start:number){
  const destination=specials[index],lunar=index===0;
  if(!destination||!Number.isFinite(start)||lunar&&!(altitude>=160&&altitude<=36000))return null;
  const r1=lunar?6378.137+altitude:KM_PER_AU,r2=destination.radius;
  const mu=lunar?398600.435507:132712440041.27942;
  const a=(r1+r2)/2,e=(r2-r1)/(r2+r1);
  const seconds=Math.PI*Math.sqrt(a**3/mu);
  const speed=Math.sqrt(mu*(2/r1-1/a)),delta=Math.abs(speed-Math.sqrt(mu/r1));
  const scale=144/Math.max(r1,r2);
  const path=Array.from({length:181},(_,i)=>{
    const theta=i*Math.PI/180;
    return (scale*a*(Math.cos(theta)-e)).toFixed(3)+','+(-scale*a*Math.sqrt(1-e*e)*Math.sin(theta)).toFixed(3);
  }).join(' ');
  const flight:Flight={name:lunar?'Parking terrestre → rayon lunaire':'Orbite terrestre → rayon de '+destination.name,
    departure:start,days:seconds/86400,c3:lunar?null:delta**2,delta,created:Date.now(),source:destination.source,
    basis:destination.basis+' · demi-ellipse à deux corps, départ circulaire à '+r1+' km, cible radiale à '+r2+' km, sans synchronisation ni capture'};
  return {flight,path,start:r1*scale,end:r2*scale,arrival:start+flight.days*dayMs,lunar};
}

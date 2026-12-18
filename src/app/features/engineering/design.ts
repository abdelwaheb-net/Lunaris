import { Injectable, computed, signal } from '@angular/core';
import { record, save, stored } from '../../core/remote';
import { DocumentInput } from '../../core/workspace';
import { exportJson } from '../../core/research-state';

// Adjustable teaching assumptions, never inferred from a real vehicle.
export const initial={height:500,inclination:50,bus:8,payload:2,limit:15,base:12,sensor:10,duty:30,solar:40,battery:20,
  frequency:2200,range:1000,eirp:30,gain:12,loss:3,sensitivity:-120};
type Inputs=typeof initial;
type Key=keyof Inputs;
export const fields:[Key,string,number,number][]=[
  ['height','Altitude circulaire (km)',160,50000],['inclination','Inclinaison (°)',0,180],
  ['bus','Plateforme équipée (kg)',.01,100000],['payload','Charge utile (kg)',0,100000],['limit','Allocation totale (kg)',.01,200000],
  ['base','Consommation de base (W)',0,1e6],['sensor','Charge utile active (W)',0,1e6],['duty','Temps actif (%)',0,100],
  ['solar','Puissance solaire nette en lumière (W)',0,1e6],['battery','Capacité utilisable (Wh)',0,1e7],
  ['frequency','Fréquence (MHz)',1,100000],['range','Distance de liaison (km)',1,100000],
  ['eirp','PIRE (dBm)',-120,120],['gain','Gain de réception (dBi)',-50,100],['loss','Autres pertes (dB)',0,200],['sensitivity','Sensibilité (dBm)',-250,50]
];
function valid(x:unknown):x is Inputs{
  return record(x)&&fields.every(([key,,min,max])=>{const v=x[key];return typeof v==='number'&&v>=min&&v<=max;});
}
export function evaluate(x:Inputs){
  if(!valid(x))return null;
  const radius=6378.137+x.height,period=2*Math.PI*Math.sqrt(radius**3/398600.435507)/60;
  const fraction=Math.asin(6378.137/radius)/Math.PI;
  const mass=x.bus+x.payload,power=x.base+x.sensor*x.duty/100;
  const balance=(x.solar*(1-fraction)-power)*period/60;
  const need=power*fraction*period/60;
  const loss=20*Math.log10(4*Math.PI*x.range*1000*x.frequency*1e6/299792458);
  const margin=x.eirp+x.gain-x.loss-loss-x.sensitivity;
  const horizon=Math.sqrt(radius**2-6378.137**2);
  const flags:string[]=[];
  if(mass>x.limit)flags.push('Allocation de masse dépassée.');
  if(balance<0)flags.push('Déficit énergétique sur une révolution.');
  if(need>x.battery)flags.push('Capacité insuffisante pendant l’éclipse modélisée.');
  if(margin<0)flags.push('Niveau reçu sous le seuil déclaré.');
  if(x.range<x.height||x.range>horizon)flags.push('Distance incompatible avec une station au sol en visibilité géométrique.');
  return {period,mass,power,eclipse:period*fraction,need,balance,loss,margin,horizon,flags};
}
interface Design {name:string;payload:string;at:number;values:Inputs}
function history():Design[]{
  const list=stored('designs6');
  return Array.isArray(list)?list.filter(v=>record(v)&&typeof v['name']==='string'&&typeof v['payload']==='string'&&
    typeof v['at']==='number'&&valid(v['values'])).slice(0,8):[];
}
@Injectable({providedIn:'root'})
export class Engineering{
  readonly name=signal('Concept A');
  readonly payload=signal('Caméra expérimentale');
  readonly values=signal<Inputs>({...initial});
  readonly result=computed(()=>evaluate(this.values()));
  readonly designs=signal<Design[]>(history());
  readonly records=computed(()=>this.designs().map(d=>({...d,metrics:evaluate(d.values)!})));
  readonly notice=signal('');
  set(key:Key,v:number){this.values.update(x=>({...x,[key]:v}));}
  restore(d:Design){this.values.set({...d.values});this.name.set(d.name);this.payload.set(d.payload);}
  keep(){
    if(!this.result()||!this.name().trim())return;
    const d={name:this.name().trim(),payload:this.payload().trim(),values:this.values(),at:Date.now()};
    this.designs.update(list=>[d,...list].slice(0,8));
    this.notice.set(save('designs6',this.designs())?'Configuration conservée.':'Session temporaire, export recommandé.');
  }
  readonly capture=():DocumentInput=>({
    title:this.name().trim()||'Concept de satellite',kind:'Simulation',summary:'Budget orbital indicatif · '+this.payload(),
    method:'Orbite circulaire, ombre cylindrique centrale, puissance moyennée et perte en espace libre.',
    limits:'Hypothèses de conception uniquement. Aucun bilan thermique, dégradation, occultation radio, Doppler ou validation de vol.',
    citations:[{name:'JPL · paramètres',url:'https://ssd.jpl.nasa.gov/astro_par.html'},{name:'UIT-R P.525',url:'https://www.itu.int/rec/R-REC-P.525/en'}],
    data:{at:Date.now(),values:this.values(),metrics:this.result(),fields,comparison:this.records()}
  });
  download(){exportJson('lunaris-concept',this.capture());}
}

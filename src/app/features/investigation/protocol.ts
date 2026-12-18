import { Field, Model, Recipe, Series, lookup, problem, recipe } from '../cosmic/registry';
import type { Comparison } from '../cosmic/comparison';

export const algorithm='lunaris-sweep-1';
export interface Measurements {
  csv:string; file:string; digest:string; source:string; version:string; xUnit:string; yUnit:string; offset:number;
  at:number; checkedBy:string;
}
export interface Protocol {
  spec:Recipe; key:string; low:number; high:number; count:number; curve:number;
  threshold:number; tolerance:number; gaussian:boolean; rank:boolean;
}
export interface Experiment {protocol:Protocol; data?:Measurements}
export interface Scenario {
  parameter:number; x:Series; y:Series; diagnostics:string[]; metrics:{label:string;value:number;unit:string}[];
  fit?:Pick<Comparison,'rmse'|'chi2'|'mae'|'bias'>; weight?:number;
}
export interface Findings {
  scenarios:Scenario[]; range:[number,number]; effect:number; slope:number; best?:number;
  paired?:Comparison; interval?:[number,number]; anomalies:{line:number;score:number}[];
  ranking:{key:string;value:number;unit:string;impact:number|null}[];
  notes:string[]; alternative?:{label:string;rmse:number;chi2:number|null};
}
interface Channel {key:string; axis:string; unit:string; labels:string[]; alternative?:number}
const channels:Record<string,Channel>={
  web:{key:'amplitude',axis:'Croissance D',unit:'1',labels:['Pic échantillonné|1','Pic théorique|1'],alternative:1},
  expansion:{key:'h',axis:'Âge cosmique',unit:'Gyr',labels:['Facteur a|1','Taux de Hubble|km/s/Mpc','Séparation physique|Mpc']},
  encounter:{key:'speed',axis:'Temps',unit:'Myr',labels:['Séparation|kpc','Formation stellaire supposée|M☉/an']},
  decay:{key:'sat',axis:'Temps',unit:'Gyr',labels:['Distance au centre|kpc','Fraction de masse intérieure|1']},
  halo:{key:'speed',axis:'Rayon',unit:'kpc',labels:['Vitesse totale|km/s','Baryons seuls|km/s','Halo seul|km/s'],alternative:1},
  hole:{key:'mass',axis:'Rayon',unit:'km',labels:['Temps propre / temps distant|1','Décalage z|1','Hauteur du plongement|km']},
  lens:{key:'impact',axis:'Temps relatif au pic',unit:'j',labels:['Amplification|1']},
  binary:{key:'primary',axis:'Temps écoulé',unit:'s',labels:['Fréquence gravitationnelle|Hz','Séparation|km']},
  pulsar:{key:'rate',axis:'Temps',unit:'an',labels:['Période|ms','Puissance de freinage|W']},
  shell:{key:'speed',axis:'Âge',unit:'an',labels:['Rayon|pc','Diamètre apparent|arcsec']},
  jet:{key:'beta',axis:'Angle',unit:'°',labels:['Vitesse apparente|c','Facteur Doppler|1']},
  world:{key:'albedo',axis:'Latitude',unit:'°',labels:['Insolation moyenne|W/m²','Puissance absorbée|W/m²','Énergie par rotation|MJ/m²']},
  particle:{key:'energy',axis:'Vitesse',unit:'c',labels:['Cinétique relativiste|MeV','Cinétique classique|MeV','Facteur γ|1'],alternative:1},
  star:{key:'radius',axis:'Température',unit:'K',labels:['Luminosité|L☉','Flux à 1 ua|W/m²']},
  orbit:{key:'far',axis:'Temps',unit:'s',labels:['Rayon|km','Vitesse|km/s','X|km','Y|km']}
};
export function output(p:Protocol){
  const channel=channels[p.spec.model], [name,yUnit]=channel.labels[p.curve].split('|');
  return {...channel,name,yUnit};
}
export const numericFields=(m:Model)=>m.fields.filter(f=>!f.choices&&f.unit!=='entier');
export function bounds(f:Field,center:number){
  const step=Math.abs(center)*.1||(f.max-f.min)*.02;
  return {key:f.key,low:Math.max(f.min,center-step),high:Math.min(f.max,center+step)};
}
export function design(spec:Recipe):Protocol{
  const m=lookup(spec.model)!,f=m.fields.find(x=>x.key===channels[m.id].key)!;
  return {spec,...bounds(f,spec.params[f.key]),count:5,curve:m.id==='world'?1:0,threshold:0,tolerance:0,gaussian:false,rank:false};
}
export function grid(p:Protocol){
  const base=recipe(p.spec),m=lookup(base.model)!;
  if(!numericFields(m).some(f=>f.key===p.key)||!Number.isInteger(p.curve)||!channels[m.id].labels[p.curve]||
    typeof p.gaussian!=='boolean'||typeof p.rank!=='boolean'||![3,5,7,9].includes(p.count)||!(p.high>p.low)||![p.threshold,p.tolerance].every(n=>Number.isFinite(n)&&n>=0))
    throw new Error('Vérifiez la variable, les bornes croissantes, le nombre de points et les seuils positifs ou nuls.');
  return Array.from({length:p.count},(_,i)=>{
    const value=i===p.count-1?p.high:p.low+(p.high-p.low)*i/(p.count-1);
    const params={...base.params,[p.key]:value};
    const issue=problem(m,params);
    if(issue)throw new Error('Point '+(i+1)+' · '+issue);
    return {...base,params};
  });
}
export function validate(p:Protocol){
  try{
    const values=grid(p).map(s=>s.params[p.key]);
    if(new Set(values).size!==values.length)return 'Pas trop petit pour la précision numérique.';
    return '';
  }catch(e){return e instanceof Error&&e.message?e.message:'Paramètres ou version incompatibles.';}
}

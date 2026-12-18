import type { Model } from '../cosmic/registry';
import { Experiment, Findings, Protocol, output } from './protocol';
import type { Article } from './literature';
import type { Entity } from '../graph/cosmic-graph';

export const stages=['Observation initiale','Anomalie détectée','Candidat à investigation','Analyse en cours',
  'Validation indépendante nécessaire','Résultat reproduit','Résultat validé par expertise','Résultat non confirmé','Résultat rejeté'] as const;
export const profiles=['Administrateur','Chercheur','Étudiant','Contributeur','Observateur'] as const;
export interface Action {at:number;by:string;text:string}
export interface Decision extends Action {stage:string;reference:string;target:string}
export interface Slot {
  target:string;at:number;minutes:number;site:string;device:string;deviceId:string;alt:number;cloud:number|null;score:number;
  note:string;forecast:number|null;created:number;
}
export interface Hypothesis{
  id:string;claim:string;prediction:string;check:string;alternative:string;domain:string;theory:string;
  variables:string;assumptions:string;sources:string[];needs:string;uncertainty:string;limits:string;
}
export interface AgentNote {name:string;role:string;tools:string;limits:string;lines:string[];sources:string[];at:number}
export interface Evidence {id:string;at:number;request:Experiment;findings:Findings;trace:string;repeats?:string;identical?:boolean}
export interface Study{
  schema:'investigation-1';id:string;project:string;at:number;question:string;author:string;object?:Entity;
  model:Model;protocol:Protocol;data?:Experiment['data'];theories:Hypothesis[];articles:Article[];slots:Slot[];
  agents:AgentNote[];notes:(Action&{kind:string;subject:string;profile:string})[];log:Action[];decisions:Decision[];
  result?:Evidence;prior?:{id:string;key:string;unit:string;effect:number;rmse?:number;parameter?:number};
  pending?:string;failure?:string;approved?:Action;report?:{at:number;lines:string[];trace:string};revision:number;
}
export function hypotheses(id:string,m:Model,p:Protocol):Hypothesis[]{
  const out=output(p),f=m.fields.find(x=>x.key===p.key)!;
  const threshold=p.threshold+' '+out.yUnit;
  const common={domain:m.domain,theory:m.formula,sources:m.references,assumptions:m.validity,limits:m.limits,
    variables:f.label+' ('+f.unit+') → '+out.name+' ('+out.yUnit+') selon '+out.axis+' ('+out.unit+')',
    needs:'Mesures de '+out.name+' avec origine de '+out.axis+', unités, calibration et erreurs documentées.',
    uncertainty:'Dépend des bornes, du pas, de la résolution en abscisse et des erreurs instrumentales.',
    check:'Faire varier '+f.label+' de '+p.low+' à '+p.high+' '+f.unit+' sur '+p.count+' points. Mesurer le plus grand écart entre courbes sur 81 abscisses communes. Les autres paramètres restent fixes.'};
  return [
    {...common,id:id+'-H0',claim:'La variation de '+f.label+' produit un effet inférieur ou égal au seuil sur '+out.name+'.',
      prediction:'Écart maximal ≤ '+threshold+'.',alternative:'Une plage trop étroite ou un échantillonnage insuffisant peut masquer une réponse.'},
    {...common,id:id+'-H1',claim:out.name+' est sensible à '+f.label+' au-delà du seuil choisi.',
      prediction:'Écart maximal > '+threshold+'.',alternative:'Une variation de grille ou une approximation numérique pourrait produire un écart. Répéter avec un autre pas.'}
  ];
}
export const lastStage=(s:Study,target:string)=>s.decisions.find(d=>d.target===target)?.stage??
  (target.startsWith('Ligne ')||target==='résultat'&&s.result?.findings.anomalies.length?stages[1]:
    target==='résultat'?s.result?.findings.paired?stages[0]:s.result?'Simulation à examiner':'En attente de calcul':'Proposition');
export function workflow(s:Study){
  const data=s.data,r=s.result,fit=r?.findings.paired;
  const owners=['Research Coordination','Literature Review','Scientific Data','Responsable humain','Scientific Data',
    s.model.agent,'Responsable humain','Simulation','Statistical Analysis','Statistical Analysis','Relecteur humain','Research Coordination'];
  const pages=[0,2,1,1,1,0,1,1,1,1,5,5];
  return [
    ['Définir le problème',s.question],['Examiner la littérature',s.articles.length?s.articles.length+' notices retenues':''],
    ['Collecter les observations',data?.file],['Vérifier la provenance',data?.checkedBy],
    ['Préparer les mesures',fit?.transformations.method],['Sélectionner le modèle',s.model.name+' · '+s.model.version],
    ['Approuver le protocole',s.approved?.by],['Exécuter',r?.id],['Analyser',r?'Sensibilité et diagnostics disponibles':''],
    ['Comparer aux observations',fit?fit.rows.length+' paires':''],['Examiner les limites',s.decisions.find(d=>d.target==='résultat')?.by],
    ['Produire le rapport',s.report?.trace]
  ].map(([name,detail],i)=>({name:name!,owner:owners[i],page:pages[i],detail:detail??'',optional:[1,2,3,4,9].includes(i)}));
}
export function gaps(s:Study){
  return [!s.articles.length?'Bibliographie à compléter':'',!s.data?'Aucune série observationnelle':!s.data.checkedBy?'Provenance à examiner':'',
    !s.approved?'Protocole à approuver':'',!s.result?'Calcul à effectuer':'',!s.result?.identical?'Reproduction locale non établie':'',
    !s.decisions.some(d=>d.target==='résultat'&&d.reference)?'Aucun avis documenté sur le résultat':''].filter(Boolean);
}

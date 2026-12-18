import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { identifier } from '../../core/workspace';
import { Provenance } from '../../core/provenance';
import { exportJson } from '../../core/research-state';
import { DiscoveryEngine, DiscoveryReportGenerator, Report } from './analysis';
import { CosmicStream } from '../events/stream';

export const stages=['Nouveau candidat','Analyse en cours','À vérifier','En validation humaine','Confirmé par une source fiable','Non confirmé','Rejeté'];
interface Decision {at:number;stage:string;reason:string;reference:string}
export interface Candidate{
  id:string;description:string;origin:string;point:Report['events'][number];run:string;
  method:string;limits:string;hypothesis:string;plan:string[];history:Decision[];links:string[];
}
const nist='https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm';
@Injectable({providedIn:'root'})
export class Candidates{
  private readonly engine=inject(DiscoveryEngine);
  private readonly reports=inject(DiscoveryReportGenerator);
  private readonly journal=inject(Provenance);
  readonly stream=inject(CosmicStream);
  readonly list=signal<Candidate[]>([]);
  readonly pending=computed(()=>this.list().filter(c=>stages.indexOf(c.history[0].stage)<4));
  readonly status=signal('');
  readonly watching=signal(false);
  private timer?:number;
  private last=0;
  private readonly samples=new Map<string,Report['input']>();
  constructor(){
    const kp=this.stream.weather.kp;
    effect(()=>{
      if(!this.watching()||kp.status()!=='ready'||kp.fetched()===this.last)return;
      const points=kp.data();if(!points)return;
      this.last=kp.fetched();
      try{this.index(this.engine.analyze(this.engine.quality.kp(points,this.last)));}
      catch{this.status.set('Série trop courte pour la veille.');}
    });
    inject(DestroyRef).onDestroy(()=>window.clearInterval(this.timer));
  }
  watch(){
    if(this.watching()){window.clearInterval(this.timer);this.watching.set(false);}
    else{
      this.watching.set(true);
      const poll=()=>{if(document.visibilityState==='visible'){this.stream.weather.refreshKp();this.stream.refresh();}};
      poll();this.timer=window.setInterval(poll,900000);
    }
    this.journal.log('Veille',this.watching()?'Surveillance NOAA et DONKI autorisée':'Surveillance suspendue');
  }
  index(r:Report,raw?:string){
    const run=this.journal.capture({domain:'Détection',title:r.input.source,method:r.trace.method,revision:'mad-1',
      sources:[r.input.source,nist],inputs:{dataset:r.input,originalCSV:raw},parameters:{threshold:3.5,scale:0.6745},
      steps:['Contrôle des mesures','Déduplication','Médiane et MAD','Classement absolu'],limits:r.trace.uncertainty,result:{stats:r.stats,events:r.events}});
    const reference=this.reports.reference();
    const candidates:Candidate[]=[];
    for(const point of r.events.slice(0,12)){
      if(this.list().some(c=>c.origin===r.input.source&&c.point.time===point.time&&c.point.value===point.value&&
        (r.input.unit==='Kp'||this.samples.get(c.run)?.retrieved===r.input.retrieved)))continue;
      const links:string[]=[];
      if(reference&&reference!==r&&reference.input.unit===r.input.unit){
        const other=reference.input.points.find(p=>p.time===point.time);
        if(other)links.push('Référence à cette date · '+reference.input.source+' · '+other.value+' '+r.input.unit);
      }
      const plan=this.enginePlan(r,point.delta);
      candidates.push({id:identifier(),run,origin:r.input.source,point,links,
        description:(point.delta<0?'Baisse':'Hausse')+' · '+point.value+' '+r.input.unit,
        method:r.trace.method,limits:r.trace.uncertainty,plan,hypothesis:r.input.unit==='Kp'?'Variation géomagnétique ou changement de série':'Variation de la cible ou défaut instrumental',
        history:[{at:Date.now(),stage:stages[0],reason:'Sélection automatique exploratoire',reference:''}]});
    }
    if(candidates.length){
      this.samples.set(run,r.input);
      this.list.update(l=>[...candidates,...l].slice(0,100));
      const keep=new Set(this.list().map(c=>c.run));
      for(const id of this.samples.keys())if(!keep.has(id))this.samples.delete(id);
    }
    this.status.set(candidates.length+' nouveaux candidats parmi les 12 premiers écarts · '+new Date(r.trace.instant).toISOString());
  }
  private enginePlan(r:Report,delta:number){
    return ['Contrôler les mesures voisines, les interruptions et les incertitudes.',
      r.input.unit==='Kp'?'Comparer avec les bulletins SWPC et le vent solaire.':delta<0?'Tester la répétition de la baisse et les étoiles de comparaison.':'Inspecter la saturation et les rayons cosmiques.',
      'Rechercher une observation indépendante et documenter la conclusion.'];
  }
  matches(c:Candidate){
    return this.stream.rows().filter(n=>n.timing==='instant'&&Math.abs(n.time-c.point.time)<=5400000).slice(0,10);
  }
  review(c:Candidate,stage:string,reason:string,url:string){
    const reference=url.trim();
    if(!reason.trim()||!stages.includes(stage)||stage===stages[0]||stage===c.history[0].stage){
      this.status.set('Indiquez un changement de statut et sa justification.');return;
    }
    if(reference){
      try{const u=new URL(reference);if(u.protocol!=='https:'||u.username||u.password)throw new Error();}
      catch{this.status.set('Référence HTTPS invalide.');return;}
    }
    if(stage===stages[4]&&(c.history[0].stage!==stages[3]||!reference)){
      this.status.set('Passez d’abord en validation humaine puis citez la confirmation externe en HTTPS.');return;
    }
    const entry={stage,at:Date.now(),reason:reason.trim().slice(0,800),reference};
    this.list.update(l=>l.map(row=>row.id===c.id?{...row,history:[entry,...row.history]}:row));
    this.journal.capture({domain:'Validation locale',title:c.id,inputs:{run:c.run,point:c.point},method:'Relecture humaine déclarée',
      revision:'review-1',sources:[c.origin,reference].filter(Boolean),parameters:{before:c.history[0].stage},steps:['Décision motivée'],result:entry,
      limits:'Identité et contenu de la référence non authentifiés.'});
    this.status.set('Décision locale enregistrée.');
  }
  download(c:Candidate){
    exportJson('candidat-'+c.id,{candidate:c,series:this.samples.get(c.run),coincidences:this.matches(c),status:'Évaluation locale déclarative'});
  }
}

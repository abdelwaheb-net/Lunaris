import { advisory, Council, responsibilities, restrictions } from '../universal/council';
import { skills } from '../cosmic/advisor';
import { Injectable, computed, inject, signal } from '@angular/core';
import { normalize } from '../../core/body-facts';
import { identifier } from '../../core/workspace';
import { Provenance } from '../../core/provenance';
import { AiAgentRegistry } from '../assistant/agents';
import { Answer, ScientificContextEngine } from '../assistant/intelligence';
import { DiscoveryReportGenerator } from '../discovery/analysis';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { OrbitalTrack } from '../satellites/satellites.service';
import { exportJson } from '../../core/research-state';

const capabilities:Record<string,string>={
  ...skills,...responsibilities,
  'Astronomy Research':'Références du graphe et synthèse','Solar':'Éphémérides solaires','Lunar':'Phases et éclipses',
  Planetary:'Visibilité des planètes',Observation:'Conditions locales',Exoplanet:'Catalogue et équilibre thermique',
  'Deep Space':'Objets et relations',Cosmology:'Chronologie documentée',Satellite:'Position SGP4 chargée',
  Observatory:'Inventaire local',Astrophotography:'Pose et obscurité','Space Weather':'Dernier Kp chargé',
  'Scientific Data':'Dernière analyse et cohérence des séries',Mission:'Missions et transferts'
};
function access(name:string){
  if(name==='Coordination des missions')return 'Projet actif · métadonnées des six dernières missions simulées';
  if(name==='Infrastructure'||name==='Observatory')return 'Site sélectionné · inventaire et dernier état disponible';
  if(name==='Éthique scientifique')return 'Étude ouverte et nombre d’incidents du projet';
  if(name==='Simulation')return 'Modèle sélectionné et file de calcul locale';
  if(advisory.includes(name))return 'Version ouverte de l’étude · périmètre du projet actif';
  if(name==='Astronomy Research')return 'Graphe chargé · six notices référencées au maximum';
  if(name==='Scientific Data')return 'Analyse et référence sélectionnées · instants et unités comparables';
  if(name==='Satellite'||name==='Space Weather')return 'Dernière série ou orbite chargée · fraîcheur à vérifier';
  return 'Registre local · '+capabilities[name];
}
interface Assignment {part:string;names:string[]}
interface Task {scope:string;plan:Assignment[];id:string;question:string;agents:string[];priority:number;queued:number}
interface Message {agent:string;access:string;elapsed:number;answer:Answer|null;quality:string}
interface Report extends Task {
  at:number;messages:Message[];conflicts:string[];summary:string[];run:string;
  review?:{decision:string;reason:string;at:number}
}

@Injectable({providedIn:'root'})
export class Orchestrator{
  readonly council=inject(Council);
  readonly restrictions=restrictions;
  private readonly registry=inject(AiAgentRegistry);
  private readonly journal=inject(Provenance);
  private readonly context=inject(ScientificContextEngine);
  private readonly weather=inject(SpaceWeatherService);
  private readonly analysis=inject(DiscoveryReportGenerator);
  private readonly orbit=inject(OrbitalTrack);
  readonly agents=[...this.registry.agents.map(a=>a.name),...advisory].map(name=>({name,skill:capabilities[name],access:access(name)})).filter(a=>!!a.skill);
  readonly queue=signal<Task[]>([]);
  readonly active=signal('');
  readonly history=signal<Report[]>([]);
  readonly metrics=computed(()=>this.agents.map(a=>{
    const calls=this.history().flatMap(h=>h.messages).filter(m=>m.agent===a.name);
    return {...a,calls:calls.length,usable:calls.filter(c=>c.answer&&c.quality!=='Données insuffisantes').length,
      mean:calls.length?Math.round(calls.reduce((s,c)=>s+c.elapsed,0)/calls.length):0};
  }));
  private running=false;
  suggest(text:string){
    const q=normalize(text);
    const names=this.registry.select(q).map(a=>a.name);
    if(/graphe|connaissance/.test(q))names.push('Astronomy Research');
    return [...new Set([...names,...this.council.matches(text)])];
  }
  plan(text:string,names:string[]){
    const parts=text.trim().split(/[?;\n]+|\s+et\s+(?=comment|pourquoi|quel|quand|peut|dans quelle)/i).map(p=>p.trim()).filter(Boolean);
    const clauses=parts.length>6?[...parts.slice(0,5),parts.slice(5).join(' · ')]:parts;
    const plan=clauses.map(part=>({part,names:this.suggest(part).filter(n=>names.includes(n))}));
    const rest=names.filter(n=>!plan.some(v=>v.names.includes(n)));
    if(rest.length){
      const unassigned=plan.filter(step=>!step.names.length);
      if(unassigned.length)for(const step of unassigned)step.names=[...rest];
      else if(plan.length===1)plan[0].names.push(...rest);
      else plan.push({part:text.trim(),names:rest});
    }
    return plan;
  }
  cancel(id:string){
    if(!this.queue().some(q=>q.id===id))return;
    this.queue.update(q=>q.filter(t=>t.id!==id));this.journal.log('Agents','Annulation · '+id);
  }
  archive(item:Report){
    if(item.scope!==this.council.scope()||!item.review)return;
    void this.council.records.write({kind:'analysis',title:item.question,summary:item.review.decision,limits:restrictions,
      links:this.council.journal.study()?[{target:this.council.journal.head(),relation:'examine'}]:[],
      status:item.review.decision,citations:item.messages.flatMap(m=>m.answer?.sources??[]),data:item});
  }
  submit(text:string,names:string[],priority:number){
    const agents=this.agents.filter(a=>names.includes(a.name)).map(a=>a.name);
    if(!text.replace(/[?;\s]/g,'')||!agents.length||this.queue().length>=12||![1,2,3].includes(priority))return;
    const task={scope:this.council.scope(),plan:this.plan(text.slice(0,500),agents),id:identifier(),question:text.trim().slice(0,500),agents,priority,queued:Date.now()};
    this.queue.update(q=>[...q,task].sort((a,b)=>b.priority-a.priority||a.queued-b.queued));
    this.journal.log('Agents','Mise en file · '+task.id);
    void this.pump();
  }
  private async pump(){
    if(this.running)return;
    this.running=true;
    try{
      while(this.queue().length){
        const task=this.queue()[0];this.queue.update(q=>q.slice(1));
        if(task.scope!==this.council.scope()){this.journal.log('Agents','Contexte changé · tâche écartée '+task.id);continue;}
        try{await this.run(task);}catch{this.journal.log('Agents','Échec de consolidation · '+task.id);}
      }
    }finally{this.running=false;this.active.set('');}
  }
  private async run(task:Task){
    const at=Date.now(),context=this.context.snapshot(),messages:Message[]=[],conflicts:string[]=[];
    const current=task.agents.includes('Scientific Data')?this.analysis.current():null;
    const previous=current?this.analysis.reference():null;
    const kp=task.agents.includes('Space Weather')?this.weather.kp.data():null;
    const orbit=task.agents.includes('Satellite')?this.orbit.orbit.data()?.raw:null;
    const inputs={context,site:this.context.time.place(),current:current?.input,reference:previous?.input,kp,orbit};
    if(current){
      const ref=previous?.input.unit===current.input.unit?previous.input.points:[];
      for(const [source,series] of [['référence',ref],['NOAA',current.input.unit==='Kp'?kp??[]:[]]] as const){
        const values=new Map(series.map(p=>[p.time,p.value] as const));
        const mismatch=current.input.points.filter(p=>values.has(p.time)&&p.value!==values.get(p.time));
        if(mismatch.length)conflicts.push(source+' · '+mismatch.length+' valeurs différentes aux mêmes instants, dont '+new Date(mismatch[0].time).toISOString()+'. Vérifier cible et étalonnage.');
      }
    }
    // Resolve capabilities only against the installed registry. No tool execution from generated text.
    const tools=this.registry.agents.filter(a=>task.agents.includes(a.name)).sort((a,b)=>Number(a.name==='Astronomy Research')-Number(b.name==='Astronomy Research'));
    for(const tool of tools){
      if(task.scope!==this.council.scope())break;
      this.active.set(tool.name);
      const started=performance.now();
      let answer:Answer|null=null,quality='Données insuffisantes';
      try{
        const topics=tool.name==='Astronomy Research'?messages.map(m=>m.answer?.object??'').join(' '):'';
        const assigned=task.plan.filter(v=>v.names.includes(tool.name)).map(v=>v.part).join(' · ');
        answer=await tool.run(normalize((assigned||task.question)+' '+topics));
        if(answer){
          const sources=(answer.sources??[]).filter(s=>/^https:\/\//i.test(s.url)&&s.name.trim());
          const missing=answer.lines.some(line=>/^(Aucun indice|Aucune analyse|Précisez)/.test(line));
          quality=missing?'Données insuffisantes':sources.length?'Référencé · confiance à examiner':'Limitée · contexte local';
          answer={...answer,sources};
        }
      }catch{quality='Échec de l’outil';}
      messages.push({agent:tool.name,access:access(tool.name),elapsed:Math.round(performance.now()-started),answer,quality});
      this.journal.log('Agents',tool.name+' · '+quality);
    }
    if(task.scope===this.council.scope()){
      for(const name of task.agents.filter(n=>advisory.includes(n))){
        this.active.set(name);
        const started=performance.now(),answer=this.council.consult(name);
        const quality=answer?'Contexte du projet · à examiner':'Données insuffisantes';
        messages.push({agent:name,access:access(name),answer,quality,elapsed:Math.round(performance.now()-started)});
        this.journal.log('Agents',name+' · '+quality);
      }
      if(task.agents.some(n=>advisory.includes(n)))conflicts.push(...this.council.conflicts());
    }else conflicts.push('Le dossier a changé. Traiter la question à nouveau.');
    for(const part of task.plan)if(!part.names.length)conflicts.push('Aucun spécialiste associé à « '+part.part+' ».');
    if(context!==this.context.snapshot())conflicts.push('Contexte modifié pendant le traitement. Refaire la revue.');
    const summary=[...new Set(messages.filter(m=>m.quality!=='Données insuffisantes').flatMap(m=>m.answer?.lines.slice(0,1)??[]))];
    const run=this.journal.capture({domain:'Agents',title:task.question,revision:'registry-3',inputs,parameters:task,
      method:'Outils locaux sélectionnés et agrégation des réponses',steps:messages.map(m=>m.agent),
      sources:[...new Set(messages.flatMap(m=>m.answer?.sources?.map(s=>s.url)??[]))],
      result:{messages,conflicts,summary},limits:'Références déclarées, sans vérification du contenu distant. Divergences limitées aux séries, critères et contextes comparables.'});
    this.history.update(h=>[{...task,at,messages,conflicts,summary,run},...h].slice(0,20));
  }
  review(item:Report,accept:boolean,reason:string){
    if(!reason.trim()||item.review||accept&&(!item.summary.length||item.conflicts.length))return;
    const review={at:Date.now(),reason:reason.trim().slice(0,500),decision:accept?'Retenu pour le travail local':'À reprendre'};
    this.history.update(list=>list.map(h=>h.id===item.id?{...h,review}:h));
    this.journal.capture({domain:'Revue humaine',title:item.question,revision:'review-1',inputs:{run:item.run,summary:item.summary},
      parameters:{agentIds:item.agents},steps:['Relecture','Décision motivée'],method:'Décision humaine locale',
      sources:[item.run],result:review,limits:'Décision propre à cet appareil, sans validation externe.'});
  }
  download(item:Report){exportJson('revue-'+item.id,item);}
}

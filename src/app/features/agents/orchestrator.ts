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
  ...skills,
  'Astronomy Research':'Références du graphe et synthèse','Solar':'Éphémérides solaires','Lunar':'Phases et éclipses',
  Planetary:'Visibilité des planètes',Observation:'Conditions locales',Exoplanet:'Catalogue et équilibre thermique',
  'Deep Space':'Objets et relations',Cosmology:'Chronologie documentée',Satellite:'Position SGP4 chargée',
  Observatory:'Inventaire local',Astrophotography:'Pose et obscurité','Space Weather':'Dernier Kp chargé',
  'Scientific Data':'Dernière analyse et cohérence des séries',Mission:'Missions et transferts'
};
interface Task {id:string;question:string;agents:string[];priority:number;queued:number}
interface Message {agent:string;elapsed:number;answer:Answer|null;quality:string}
interface Report extends Task {
  at:number;messages:Message[];conflicts:string[];summary:string[];run:string;
  review?:{decision:string;reason:string;at:number}
}

@Injectable({providedIn:'root'})
export class Orchestrator{
  private readonly registry=inject(AiAgentRegistry);
  private readonly journal=inject(Provenance);
  private readonly context=inject(ScientificContextEngine);
  private readonly weather=inject(SpaceWeatherService);
  private readonly analysis=inject(DiscoveryReportGenerator);
  private readonly orbit=inject(OrbitalTrack);
  readonly agents=this.registry.agents.map(a=>({name:a.name,skill:capabilities[a.name]})).filter(a=>!!a.skill);
  readonly queue=signal<Task[]>([]);
  readonly active=signal('');
  readonly history=signal<Report[]>([]);
  readonly metrics=computed(()=>this.agents.map(a=>{
    const calls=this.history().flatMap(h=>h.messages).filter(m=>m.agent===a.name);
    return {...a,calls:calls.length,usable:calls.filter(c=>c.answer&&c.quality!=='Données insuffisantes').length,
      mean:calls.length?Math.round(calls.reduce((s,c)=>s+c.elapsed,0)/calls.length):0};
  }));
  private running=false;
  suggest(text:string){return this.registry.select(normalize(text)).map(a=>a.name);}
  submit(text:string,names:string[],priority:number){
    const agents=this.agents.filter(a=>names.includes(a.name)).map(a=>a.name);
    if(!text.trim()||!agents.length||this.queue().length>=12||![1,2,3].includes(priority))return;
    const task={id:identifier(),question:text.trim().slice(0,500),agents,priority,queued:Date.now()};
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
      this.active.set(tool.name);
      const started=performance.now();
      let answer:Answer|null=null,quality='Données insuffisantes';
      try{
        const topics=tool.name==='Astronomy Research'?messages.map(m=>m.answer?.object??'').join(' '):'';
        answer=await tool.run(normalize(task.question+' '+topics));
        if(answer){
          const sources=(answer.sources??[]).filter(s=>/^https:\/\//i.test(s.url)&&s.name.trim());
          const missing=answer.lines.some(line=>/^(Aucun indice|Aucune analyse|Précisez)/.test(line));
          quality=missing?'Données insuffisantes':sources.length?'Référencé · confiance à examiner':'Limitée · contexte local';
          answer={...answer,sources};
        }
      }catch{quality='Échec de l’outil';}
      messages.push({agent:tool.name,elapsed:Math.round(performance.now()-started),answer,quality});
      this.journal.log('Agents',tool.name+' · '+quality);
    }
    if(context!==this.context.snapshot())conflicts.push('Contexte modifié pendant le traitement. Refaire la revue.');
    const summary=[...new Set(messages.filter(m=>m.quality!=='Données insuffisantes').flatMap(m=>m.answer?.lines.slice(0,1)??[]))];
    const run=this.journal.capture({domain:'Agents',title:task.question,revision:'registry-1',inputs,parameters:task,
      method:'Outils locaux sélectionnés et agrégation des réponses',steps:messages.map(m=>m.agent),
      sources:[...new Set(messages.flatMap(m=>m.answer?.sources?.map(s=>s.url)??[]))],
      result:{messages,conflicts,summary},limits:'Références déclarées, sans vérification du contenu distant. Conflits détectés uniquement entre séries comparables et contextes.'});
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

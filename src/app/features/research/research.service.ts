import { Provenance } from '../../core/provenance';
import { Injectable, computed, inject, signal } from '@angular/core';
import { normalize } from '../../core/body-facts';
import { record, save, stored } from '../../core/remote';
import { Citation, sources } from '../../core/science-data';
import { DocumentInput } from '../../core/workspace';
import { exportJson } from '../../core/research-state';
import { AiAgentRegistry, ToolExecutionManager } from '../assistant/agents';
import { Answer, ScientificContextEngine } from '../assistant/intelligence';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { HabitabilityAnalysisEngine } from '../exoplanets/habitability';
import { disagreements, Measurement, PublicationConnector } from './evidence';

function display(m:Measurement|null){
  if(!m)return '—';
  if(m.low===null||m.high===null)return m.value+' (intervalle incomplet)';
  return m.value+' ['+Number(m.low.toPrecision(6))+' à '+Number(m.high.toPrecision(6))+']';
}

interface Report {
  question:string;host:string;created:number;context:string;objectives:string[];sections:Answer[];
  flags:string[];limits:string[];conclusion:string;citations:Citation[];inputs:unknown;
}
function history():Report[]{
  const raw=stored('research-history');
  if(!Array.isArray(raw))return [];
  return raw.filter((r):r is Report=>record(r)&&typeof r['created']==='number'&&typeof r['question']==='string'&&
    ['flags','sections','objectives','limits','citations'].every(k=>Array.isArray(r[k]))).slice(0,12);
}

@Injectable({providedIn:'root'})
export class ResearchEngine{
  private readonly provenance=inject(Provenance);
  readonly db=inject(ExoplanetsService);
  private readonly agents=inject(AiAgentRegistry);
  private readonly tools=inject(ToolExecutionManager);
  private readonly context=inject(ScientificContextEngine);
  private readonly connector=inject(PublicationConnector);
  private readonly lab=inject(HabitabilityAnalysisEngine);
  readonly question=signal('Existe-t-il des indices de planètes habitables autour de cette étoile ?');
  readonly selected=signal('');
  readonly network=signal(false);
  readonly reports=signal<Report[]>(history());
  readonly current=signal<Report|null>(this.reports()[0]??null);
  readonly progress=signal('');
  readonly message=signal('');
  readonly hosts=computed(()=>[...new Set(this.db.all().map(p=>p.host))].sort());
  private readonly text=computed(()=>normalize(this.question()));
  private readonly hostNames=computed(()=>this.hosts().map(name=>({name,key:normalize(name)})).sort((a,b)=>b.key.length-a.key.length));
  readonly recognized=computed(()=>{
    const q=this.text();
    return this.hostNames().find(({key})=>{
      const i=q.indexOf(key);
      return i>=0&&!/[a-z0-9]/.test(q[i-1]??'')&&!/[a-z0-9]/.test(q[i+key.length]??'');
    })?.name;
  });
  readonly study=computed(()=>!!this.recognized()||/habitab|cette etoile|trappist|kepler|\btoi-|\bhd \d|exoplan.*autour/.test(this.text()));
  readonly host=computed(()=>this.study()?this.recognized()||this.selected()||(/cette etoile/.test(this.text())?this.db.current().host:''):'');
  readonly needsHost=computed(()=>this.study()&&!this.hosts().includes(this.host()));
  changeQuestion(text:string){this.selected.set('');this.question.set(text);}
  readonly plan=computed(()=>{
    const names=this.agents.select(this.text()).map(a=>a.name);
    const objectives=['Cadrer la question pour '+this.context.time.place().city+' et dater les calculs.'];
    if(this.needsHost())objectives.push('Choisir une étoile du catalogue chargé pour cette étude.');
    else if(this.study())objectives.push('Inventorier les planètes de '+this.host()+' dans PSCompPars.',
      'Comparer les publications PS, les rayons, le flux, le bilan thermique et les contraintes atmosphériques.');
    if(names.length)objectives.push('Consulter les outils locaux · '+names.join(' / '));
    else if(!this.study())objectives.push('Rechercher dans les notices astronomiques locales.');
    return [...objectives,'Séparer mesures, estimations, désaccords et données absentes.'];
  });
  private task?:AbortController;
  cancel(){this.task?.abort();}
  clear(){this.current.set(null);this.reports.set([]);if(!save('research-history',[]))this.message.set('Effacement local impossible.');}
  async run(){
    const question=this.question().trim();
    if(!question||this.progress()||this.needsHost())return;
    const control=this.task=new AbortController();
    const host=this.host(),objectives=this.plan(),context=this.context.location.label(),created=Date.now();
    const network=this.network();
    const planets=host?this.db.all().filter(p=>p.host===host):[];
    const received=this.db.feed.data()?.length?new Date(this.db.feed.fetched()).toISOString():'2026-12-18 · extrait local';
    const limits=['Routage lexical et calculs déterministes. Seules les sources indiquées ont été consultées.'];
    const flags:string[]=[];
    const inputs:Record<string,unknown>={context:this.context.snapshot()};
    this.message.set('');this.progress.set('Sélection des outils…');
    try{
      const parts=await this.tools.runAgents(question);
      control.signal.throwIfAborted();
      const sections:Answer[]=host?parts.filter(p=>!p.agents?.includes('Exoplanet')&&!p.agents?.includes('Planetary')):parts;
      let conclusion=sections.length?'Les résultats ci-dessous sont limités aux outils disponibles pour ce site et cet instant.':'Question non couverte par les outils locaux.';
      if(host){
        if(!planets.length)throw new Error('Hôte absent du catalogue chargé. Choisissez une étoile proposée.');
        this.progress.set('Collecte des publications et comparaison…');
        const evidence=await this.connector.collect(host,network,control.signal);
        control.signal.throwIfAborted();
        Object.assign(inputs,{planets,received,evidence,albedo:.3});
        if(evidence.warning)limits.push(evidence.warning);
        limits.push('PS et PSCompPars peuvent reprendre les mêmes publications. Maximum de 80 lignes PS. Les intervalles disjoints appellent un examen des hypothèses de chaque étude.',
          'Albédo supposé de 0,30, redistribution uniforme, zone calculée pour une Terre de référence entre 2 600 et 7 200 K. Le bilan ne donne pas la température de surface.');
        const inside:string[]=[];
        let unknown=0;
        for(const planet of planets){
          const model=this.lab.estimate(planet,.3);
          if(!model.limits||!model.flux)unknown++;
          else if(model.flux>=model.limits.outer&&model.flux<=model.limits.inner)inside.push(planet.name);
          const papers=evidence.rows.filter(r=>r.name===planet.name);
          flags.push(...disagreements(papers).map(text=>planet.name+' · '+text));
          const refs:Citation[]=[sources.exoplanets,model.model,...papers.map(r=>r.source)];
          if(model.atmosphere)refs.push({name:'NASA · atmosphère',url:model.atmosphere.url});
          sections.push({title:planet.name,agents:['Exoplanet'],sources:refs,
            lines:['PSCompPars · '+received+' · rayon '+this.db.details(planet)[3]+' · flux '+(model.flux?.toPrecision(4)??'—')+' S⊕',
              model.trace.method+' · température stellaire '+(planet.teff??'—')+' K',
              model.zone+' · estimation '+(model.temperature?.toFixed(0)??'—')+' K · '+model.trace.uncertainty,
              model.atmosphere?.label??'Aucun diagnostic atmosphérique référencé localement.',
              evidence.origin+' · '+evidence.received+' · '+papers.length+' lignes',
              ...papers.filter(r=>r.radius||r.flux).map(r=>r.source.name+' · R⊕ '+display(r.radius)+' · S⊕ '+display(r.flux))]});
        }
        conclusion=planets.length+' planètes examinées autour de '+host+'. '+(inside.length?'Dans la zone du modèle · '+inside.join(', ')+'. ':'Aucune position dans la zone établie par ce calcul. ')+unknown+' cas indéterminés. Ces indices ne démontrent ni habitabilité réelle ni présence de vie.';
      }
      const citations=[...new Map(sections.flatMap(s=>s.sources??[]).map(c=>[c.url,c] as const)).values()];
      const report:Report={created,context,question,objectives,host,sections,citations,flags,limits,conclusion,inputs};
      this.provenance.capture({domain:'Recherche',title:question,revision:'research-7.1',inputs,parameters:{host,created,context},
        method:'Revue des données et des références disponibles',steps:objectives,sources:citations.map(s=>s.url),
        result:{sections,flags,conclusion},limits:limits.join(' · ')||'Revue exploratoire, validation scientifique nécessaire.'});
      this.current.set(report);this.reports.update(list=>[report,...list].slice(0,12));
      if(!save('research-history',this.reports()))this.message.set('Historique temporaire. Exportez le rapport.');
    }catch(e){this.message.set(control.signal.aborted?'Recherche annulée.':e instanceof Error?e.message:'Recherche indisponible.');}
    finally{this.task=undefined;this.progress.set('');}
  }
  readonly capture=():DocumentInput=>{
    const r=this.current()!;
    return {kind:'Rapport',title:r.question,summary:r.conclusion,method:r.objectives.join(' '),limits:r.limits.join(' '),citations:r.citations,data:r};
  };
  download(){exportJson('lunaris-recherche',this.current());}
}

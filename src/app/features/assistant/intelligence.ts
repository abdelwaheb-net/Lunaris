import { Injectable, computed, inject, signal } from '@angular/core';
import { Citation, SourceId, sources } from '../../core/science-data';
import { ResearchState } from '../../core/research-state';
import { normalize, radii } from '../../core/body-facts';
import { PlanetaryCalculationsService } from '../../core/planetary-calculations.service';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { EclipseCalculationsService } from '../../core/eclipse-calculations.service';
import { EphemerisService, LunarCalculationsService } from '../../core/luminaries.service';
import { PreferencesService } from '../../core/preferences.service';
import { ObservationPlanner } from '../../core/observation-planner.service';


export interface Answer { agents?:string[]; title:string; lines:string[]; route?:string; object?:string; sources?:Citation[] }
export interface Exchange { question:string; context:string; answer:Answer }
export interface AssistantRequest {
  question: string;
  context: { city:string; timezone:string; instant:string; sunAltitude:number; moonAltitude:number; moonPhase:string };
}

@Injectable({providedIn:'root'})
export class LocationContextService {
  readonly time=inject(EphemerisService).time;
  readonly label=computed(()=>this.time.place().city+' · '+this.time.format(this.time.minute(),'stamp')+' · '+this.time.place().timezone);
}

@Injectable({providedIn:'root'})
export class ScientificContextEngine {
  readonly location=inject(LocationContextService);
  readonly planets=inject(PlanetaryCalculationsService);
  readonly planner=inject(ObservationPlanner);
  readonly core = inject(EphemerisService);
  readonly time = this.core.time;
  readonly lunar = inject(LunarCalculationsService);
  readonly eclipses = inject(EclipseCalculationsService);
  readonly conditions = inject(ObservationConditionsService);
  readonly preferences = inject(PreferencesService);
  readonly snapshot = computed<AssistantRequest['context']>(()=>({
    city:this.time.place().city,timezone:this.time.place().timezone,instant:new Date(this.time.minute()).toISOString(),
    sunAltitude:this.core.sky().sun.altitude,moonAltitude:this.core.sky().moon.altitude,
    moonPhase:this.lunar.phaseName(this.core.sky().phase)
  }));
}


interface DocumentEntry { terms:string[]; source:SourceId; title:string; text:string }
@Injectable({providedIn:'root'})
export class KnowledgeRetrievalEngine {
  private readonly entries:DocumentEntry[]=[
    {terms:['aurore','aurores','ovation'],source:'aurora',title:'Aurores',
      text:'Le vent solaire perturbe la magnétosphère. Des particules excitent les gaz de la haute atmosphère qui émettent de la lumière. Le modèle OVATION décrit une zone potentielle. Le ciel local doit aussi être sombre et dégagé.'},
    {terms:['exoplanete','exoplanetes','transit planetaire'],source:'exoplanets',title:'Planètes extrasolaires',
      text:'Une exoplanète orbite autour d’une autre étoile. Lors d’un transit, la diminution de lumière dépend du rapport des surfaces apparentes. Une mesure de vitesse radiale seule donne souvent une masse minimale.'},
    {terms:['phases','pourquoi la lune change','croissant','quartier'],source:'moon',title:'Cycle lunaire',
      text:'Au fil de son orbite, la Lune nous montre différentes portions de sa moitié éclairée par le Soleil. Au premier quartier, nous voyons environ la moitié du disque éclairée.'},
    {terms:['occultation','alignement','pourquoi une eclipse','comment se produit'],source:'eclipse',title:'Alignements',
      text:'Une occultation se produit lorsqu’un corps plus proche masque un objet lointain. L’inclinaison de l’orbite lunaire empêche les éclipses de se produire à chaque lunaison.'}
  ];
  retrieve(text:string) {
    return this.entries.filter(d=>d.terms.some(term=>text.includes(term)));
  }
}

@Injectable({providedIn:'root'})
export class SourceAttributionEngine {
  cite(...ids:SourceId[]) {return [...new Set(ids)].map(id=>sources[id]);}
}

@Injectable({providedIn:'root'})
export class ScientificResponseGenerator {
  report(parts:Answer[]):Answer {
    const citations=new Map(parts.flatMap(part=>(part.sources??[]).map(c=>[c.url,c] as const)));
    return {title:'Rapport d’observation',route:'/conditions',sources:[...citations.values()],
      lines:parts.flatMap(p=>[p.title,...p.lines])};
  }
  plain(exchange:Exchange) {
    const {answer:a}=exchange;
    return [exchange.context,exchange.question,a.title,...a.lines,...(a.sources??[]).map(s=>s.name+' · '+s.url)].join('\n');
  }
}

@Injectable({providedIn:'root'})
export class ConversationContextManager {
  private readonly state=inject(ResearchState);
  readonly history=signal<Exchange[]>([]);
  readonly lastTarget=signal('');
  remember(turn:Exchange) {
    this.state.assistant.set({title:turn.answer.title,time:Date.now()});
    this.history.update(old=>[turn,...old].slice(0,40));
  }
  clear(){this.state.assistant.set(null);this.history.set([]);this.lastTarget.set('');}
}

@Injectable({providedIn:'root'})
export class AstronomicalToolRegistry {
  private readonly context=inject(ScientificContextEngine);
  private readonly attribution=inject(SourceAttributionEngine);
  private readonly knowledge=inject(KnowledgeRetrievalEngine);
  private readonly formatter=inject(ScientificResponseGenerator);
  private readonly conversation=inject(ConversationContextManager);
  private readonly tools = {
    solar:()=>this.ephemeris('soleil'),
    moon:()=>this.ephemeris('phase lunaire'),
    eclipse:()=>this.ephemeris('eclipse'),
    observing:()=>this.ephemeris('planetes ce soir'),
    quality:()=>this.quality()
  };
  private quality():Answer {
    const {planner,time}=this.context;
    const best=planner.best();
    const lines=best?[
      'Indice indicatif '+best.score+'/100 · '+time.format(best.time,'stamp'),
      ...best.criteria.map(c=>c.label+' · '+c.detail),
      best.forecast?'Prévision horaire du '+time.format(best.forecast.instant,'stamp'):'Météo non incluse. Chargez les prévisions dans le planificateur.',
      planner.recommendation()
    ]:['Aucune fenêtre avec les seuils actuels sur 24 heures.'];
    const reading=planner.feeds.brightness.data();
    if(best && reading && best.criteria.some(c=>c.label==='Noirceur du site')){
      lines.push('Photométrie · '+reading.source+' · '+time.format(reading.instant,'stamp'));
    }
    return {title:'Observation de '+planner.name(),route:'/conditions',lines,
      sources:best?.forecast?this.attribution.cite('engine','weather'):this.attribution.cite('engine')};
  }
  execute(question:string):Answer|null {
    let text=normalize(question);
    const named=this.context.planets.current().find(p=>text.includes(normalize(p.name)));
    if(named)this.conversation.lastTarget.set(named.name);
    else if(/cette planete|celle-ci|la meme/.test(text))text+=' '+normalize(this.conversation.lastTarget());
    if(/rapport|bilan|resume de la nuit/.test(text)) {
      const parts=Object.values(this.tools).map(run=>run()).filter((a):a is Answer=>!!a);
      return this.formatter.report(parts.map(a=>({...a,sources:a.sources??this.attribution.cite('engine')})));
    }
    if(/qualite|score|conditions|nuage/.test(text)) {
      if(named)this.context.planner.target.set(named.id);
      return this.quality();
    }
    const docs=this.knowledge.retrieve(text);
    const localBody=Object.keys(radii).find(name=>text.includes(normalize(name)));
    if(localBody&&/explique|diametre|rayon/.test(text)&&!this.context.planets.current().some(p=>p.name===localBody)){
      const star=localBody==='Soleil',earth=localBody==='Terre';
      const classification=star?'Étoile au centre du système solaire':earth?'Planète tellurique du système solaire':
        'Satellite naturel de '+(localBody==='Lune'?'la Terre':'Jupiter');
      return {title:localBody,route:localBody==='Lune'?'/lune':'/planetarium',
        lines:[classification,(star?'Rayon nominal':'Rayon moyen')+' · '+this.context.preferences.distance(radii[localBody],2)],
        sources:this.attribution.cite(earth?'planets':star?'sun':'moons')};
    }
    if(docs.length && !/rouge|cuivre|sang/.test(text)) return {
      title:docs.map(d=>d.title).join(' · '),lines:docs.map(d=>d.text),sources:this.attribution.cite(...docs.map(d=>d.source))};
    const planet=this.context.planets.current().find(p=>text.includes(normalize(p.name)));
    if(planet && !/soir|observer|photograph|quand|visible/.test(text)){
      const p=planet;
      return {title:p.name+' · depuis '+this.context.time.place().city,route:'/systeme',
        lines:['Rayon moyen · '+this.context.preferences.distance(radii[p.name],1),
          'Période orbitale · '+p.period.toFixed(2)+' jours',
          'Distance au site · '+this.context.preferences.distance(p.distance),
          'Hauteur · '+p.altitude.toFixed(2)+'° · azimut '+p.azimuth.toFixed(2)+'°',
          'Magnitude apparente · '+p.magnitude.toFixed(2)+' · '+p.constellation],
        sources:this.attribution.cite('engine','planets')};
    }
    const answer=this.ephemeris(text);
    return answer ? {...answer,sources:this.attribution.cite(/rouge|cuivre|sang/.test(text)?'eclipse':'engine')} : null;
  }
  private ephemeris(question:string): Answer | null {
    const { core,time,conditions,eclipses,preferences,snapshot }=this.context;
    const text=normalize(question);
    if (/rouge|cuivre|sang/.test(text) && /lune|lunaire/.test(text)) return {
      title:'Pourquoi la Lune rougit', route:'/eclipses', lines:[
        'Pendant une éclipse totale, une partie de la lumière solaire traverse l’atmosphère terrestre avant d’atteindre la Lune. Le bleu est davantage diffusé. La lumière transmise et déviée vers la Lune est surtout rouge.',
        'Une Lune basse peut également paraître orange, même en dehors d’une éclipse, à cause du trajet dans notre atmosphère.'
      ]
    };
    if (/eclipse/.test(text)) {
      if (eclipses.unavailable()) return {title:'Calcul indisponible',route:'/eclipses',lines:['Le calendrier de ce site n’a pas pu être calculé.']};
      const eclipse=eclipses.upcoming().find(e=>e.visible && (!/solaire/.test(text)||e.solar) && (!/lunaire/.test(text)||!e.solar));
      return {title:eclipse?.title ?? 'Aucune éclipse locale dans le calendrier',route:'/eclipses',lines:eclipse?[
        'Début du phénomène · '+time.format(eclipse.start,'stamp'),
        'Première visibilité théorique · '+time.format(eclipse.firstVisible,'stamp'),
        'Maximum · '+time.format(eclipse.peak,'stamp'),
        'Au moins une partie du phénomène est au-dessus de l’horizon théorique. Le maximum peut se produire sous l’horizon.'
      ]:[]};
    }
    if (/lune|lunaire/.test(text) && /phase|illumination|eclaire|pleine|nouvelle/.test(text)) {
      const sky=core.sky();
      return {title:snapshot().moonPhase,route:'/lune',lines:[
        (sky.illumination*100).toFixed(1)+' % éclairée · hauteur '+sky.moon.altitude.toFixed(1)+'°',
        'Pleine lune · '+time.format(sky.nextFull,'stamp'),'Nouvelle lune · '+time.format(sky.nextNew,'stamp')
      ]};
    }
    const target=conditions.remaining().find(p=>text.includes(normalize(p.name)));
    if (target || /planete|observer|photograph/.test(text)) {
      const choices=target?[target]:conditions.remaining().filter(p=>p.name!=='Lune');
      const p=preferences.value();
      const lines=choices.flatMap(t=>t.windows.map(w=>t.name+' · '+time.format(w.start,'stamp')+' – '+time.format(w.end)+
        (w.best>=time.minute()?' · maximum à '+time.format(w.best)+' ('+w.altitude.toFixed(1)+'°)':' · maximum déjà passé')));
      return { title:'Créneaux de cette nuit',route:target?'/photo':'/systeme',lines:[
        ...(lines.length?lines:['Aucun créneau restant avec les critères actuels.']),
        'Soleil ≤ '+p.darkness+'°, cible ≥ '+p.minAltitude+'°. Pas de 10 min, sans estimation de la météo ni de la détection à l’œil nu.'
      ]};
    }
    if (/soleil|crepuscule/.test(text)) return {title:'Course solaire du jour',route:'/',lines:[
      ...core.day().sun.events.map(e=>(e.rising?'Lever':'Coucher')+' · '+time.format(e.time)),
      'Midi solaire · '+time.format(core.day().transit),'Nuit astronomique · '+time.format(core.day().astronomical.dusk)
    ]};
    return null;
  }

}
export { KnowledgeRetrievalEngine as AstronomyKnowledgeBase, ScientificResponseGenerator as ResponseFormatter,
  SourceAttributionEngine as SourceAttributionService, ConversationContextManager as ConversationManager };

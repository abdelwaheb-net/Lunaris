import { Injectable, computed, inject, signal } from '@angular/core';
import { config } from '../../core/config';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { EclipseCalculationsService } from '../../core/eclipse-calculations.service';
import { EphemerisService, LunarCalculationsService } from '../../core/luminaries.service';
import { PreferencesService } from '../../core/preferences.service';
import { record } from '../../core/remote';

export interface Answer { title:string; lines:string[]; route?:string }
export interface Exchange { question:string; context:string; answer:Answer }
export interface AssistantRequest {
  question: string;
  context: { city:string; timezone:string; instant:string; sunAltitude:number; moonAltitude:number; moonPhase:string };
}

@Injectable({providedIn:'root'})
export class AstronomyContextService {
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

const normalize = (value:string)=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');

@Injectable({providedIn:'root'})
export class AssistantService {
  private readonly context = inject(AstronomyContextService);
  readonly history = signal<Exchange[]>([]);
  readonly busy = signal(false);
  readonly available = !!config.assistant;
  private request?:AbortController;

  answer(question:string): Answer | null {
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

  async ask(input:string, remote:boolean) {
    const question=input.trim().slice(0,600);
    if (!question || this.busy()) return;
    const data=this.context.snapshot();
    const context=data.city+' · '+this.context.time.format(this.context.time.minute(),'stamp')+' · '+data.timezone;
    let answer=this.answer(question);
    if (!answer && remote && config.assistant) {
      this.busy.set(true);
      const controller=this.request=new AbortController();
      const timer=window.setTimeout(()=>controller.abort(),25000);
      try {
        const request:AssistantRequest={question,context:data};
        const response=await fetch(config.assistant,{method:'POST',mode:'same-origin',signal:controller.signal,
          headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
        const body:unknown=await response.json();
        if(!response.ok || !record(body) || typeof body['answer']!=='string' || !body['answer'].trim()) throw new Error();
        answer={title:'Réponse du modèle distant · à vérifier',lines:[body['answer'].slice(0,4000)]};
      } catch {answer={title:'Service distant indisponible',lines:['Les calculs locaux restent accessibles.']};}
      finally {clearTimeout(timer);this.busy.set(false);}
    }
    const reply=answer ?? {title:'Question hors du domaine local',lines:['Je peux calculer les phases, les horaires solaires, les éclipses et les créneaux d’observation. Essayez un exemple.']};
    this.history.update(old=>[{question,context,answer:reply},...old].slice(0,40));
  }
  ngOnDestroy(){this.request?.abort();}
}

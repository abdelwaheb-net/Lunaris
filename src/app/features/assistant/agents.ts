import { Advisor } from '../cosmic/advisor';
import { Injectable, Injector, inject } from '@angular/core';
import { normalize } from '../../core/body-facts';
import { ResearchState } from '../../core/research-state';
import { sources } from '../../core/science-data';
import { Answer, AstronomicalToolRegistry, ResponseFormatter, ScientificContextEngine } from './intelligence';

interface Agent {
  name:string;
  match:RegExp;
  run:(text:string)=>Answer|null|Promise<Answer|null>;
}

@Injectable({providedIn:'root'})
export class AiAgentRegistry {
  private readonly local=inject(AstronomicalToolRegistry);
  private readonly injector=inject(Injector);
  private readonly context=inject(ScientificContextEngine);
  private readonly research=inject(ResearchState);

  readonly agents:Agent[]=[
    ...inject(Advisor).tools,
    {name:'Astronomy Research',match:/recherche|bibliographie|catalogue|synthese/,run:async text=>{
      const {CosmicEntityService}=await import('../graph/cosmic-graph');
      const db=this.injector.get(CosmicEntityService);
      const hits=db.graph.snapshot().entities.filter(e=>e.source.url.startsWith('https://')&&!e.source.name.includes('fichier déclaré')&&
        normalize(e.name).length>=3&&(' '+text+' ').includes(' '+normalize(e.name)+' ')).slice(0,6);
      return hits.length?{title:'Références du graphe',lines:hits.map(e=>e.name+' · '+e.detail),sources:hits.map(e=>e.source),route:'/connaissances'}:null;
    }},
    {name:'Satellite',match:/satellite|norad|sgp4|\biss\b/,run:async ()=>{
      const {OrbitalTrack}=await import('../satellites/satellites.service');
      const track=this.injector.get(OrbitalTrack),o=track.orbit.data(),p=track.at(this.context.time.minute());
      if(!o||!p)return null;
      return {title:o.name+' · sélection chargée',lines:[o.source+' · époque '+new Date(o.epoch).toISOString(),
        'Estimation SGP4 · '+p.coord.map(n=>n.toFixed(3)+'°').join(' / ')+' · '+p.altitude.toFixed(1)+' km. Incertitude inconnue.'],
        route:'/satellites',sources:[{name:'Modèle satellite.js',url:'https://github.com/shashwatak/satellite-js'}]};
    }},
    {name:'Solar',match:/soleil|crepuscule|midi solaire/,run:t=>this.local.execute(/diametre|rayon/.test(t)?'rayon du soleil':'soleil')},
    {name:'Lunar',match:/lune|lunaire|eclipse|croissant|quartier/,run:t=>
      this.local.execute(/rouge|eclipse|phases|pourquoi|croissant|quartier/.test(t)?t:/rayon|diametre/.test(t)?'rayon lune':'phase lunaire')},
    {name:'Planetary',match:/\b(planetes?|mercure|venus|mars|jupiter|saturne|uranus|neptune|celle-ci)\b/,run:t=>{
      const planet=this.context.planets.current().find(p=>t.includes(normalize(p.name)));
      return this.local.execute(planet?planet.name+(/soir|observer|photograph|quand|visible/.test(t)?' ce soir':''):t);
    }},
    {name:'Observation',match:/qualite|score|conditions|nuage|observer|photograph/,run:t=>this.local.execute('conditions '+t)},
    {name:'Deep Space',match:/galaxi|amas |nebuleuse|pulsar|quasar|trou noir|sgr a|\bm\s?\d+|\bngc|sirius|vega|betelgeuse|andromede|\bhip\s*\d+|ciel profond|3c 273|1987a/,run:async t=>{
      const {DeepSpaceCatalog}=await import('../deep-space/catalog');
      const catalog=this.injector.get(DeepSpaceCatalog);
      await catalog.stars.initial;
      const obj=catalog.recognize(t);
      if(obj&&/lien|relation|satellite|associe|voisin/.test(t)){
        const {CosmicRelationshipService}=await import('../graph/cosmic-graph');
        const links=this.injector.get(CosmicRelationshipService).neighbors(obj.name).filter(l=>!l.edge.proposed);
        return {title:'Relations de '+obj.name,object:obj.name,route:'/connaissances',
          lines:links.length?links.map(({edge})=>[edge.from,edge.label,edge.to].join(' ')):['Aucune relation documentée dans cet extrait.'],
          sources:[...new Map([obj.source,...links.map(l=>l.edge.source)].map(s=>[s.url,s] as const)).values()]};
      }
      return obj?{title:obj.name+' · '+obj.type,object:obj.name,route:'/espace-profond',sources:[obj.source,sources.engine],
        lines:[catalog.coordinates(obj),'Hauteur géométrique estimée au site · '+catalog.altitude(obj).toFixed(1)+'°',
          'Position de catalogue, sans mouvement propre ni réfraction.']}:
        {title:'Ciel profond',route:'/espace-profond',sources:[sources.simbad],lines:['Précisez un identifiant du catalogue local, par exemple M 31.']};
    }},
    {name:'Exoplanet',match:/exoplan|trappist|kepler|proxima|\btoi-|\bhd \d|habitabil|51 peg|hr 8799/,run:async t=>{
      const {ExoplanetsService}=await import('../exoplanets/exoplanets.service');
      const db=this.injector.get(ExoplanetsService);
      const p=db.all().find(x=>t.includes(normalize(x.name)))??(/selection|cette exoplanete/.test(t)?db.current():null);
      if(!p){
        const host=db.all().find(x=>t.includes(normalize(x.host)))?.host;
        if(host)return {title:host,route:'/exoplanetes',sources:[sources.exoplanets],lines:[db.all().filter(x=>x.host===host).map(x=>x.name).join(' · ')]};
        return this.local.execute(t)??{title:'Catalogue chargé',route:'/exoplanetes',sources:[sources.exoplanets],lines:['Précisez le nom complet d’une planète du catalogue.']};
      }
      const {HabitabilityAnalysisEngine}=await import('../exoplanets/habitability');
      const lab=this.injector.get(HabitabilityAnalysisEngine).estimate(p,0.3);
      return {title:p.name,object:p.name,route:'/exoplanetes',sources:[sources.exoplanets,lab.model],lines:[
        'Étoile · '+p.host+' · période '+db.details(p)[5]+' · rayon '+db.details(p)[3],
        'Modèle terrestre, albédo 0,30 · '+lab.zone+' · équilibre '+(lab.temperature===null?'indéterminé':Math.round(lab.temperature)+' K'),
        lab.trace.uncertainty,'Valeurs composites. Ces indicateurs ne permettent pas de conclure à la présence de vie.']};
    }},
    {name:'Space Weather',match:/\bkp\b|tempete geomagnetique|meteo spatiale/,run:async ()=>{
      const {SpaceWeatherService}=await import('../space-weather/space-weather.service');
      const weather=this.injector.get(SpaceWeatherService);
      const v=weather.latest();
      return {title:'Activité géomagnétique',route:'/meteo',sources:[sources.kp],lines:[v?
        'Dernier indice NOAA chargé · Kp '+v.value+' · '+new Date(v.time).toISOString()+(weather.stale()?' · relevé ancien':''):'Aucun indice chargé. Ouvrez la météo spatiale pour actualiser les données.']};
    }},
    {name:'Mission',match:/mission|voyager|juno|perseverance|clipper|transfert|reconnaissance orbiter/,run:async t=>{
      const {missions}=await import('../missions/missions.service');
      const mission=missions.find(m=>t.includes(normalize(m.name)));
      if(/transfert/.test(t))return {title:'Transfert de Hohmann',route:'/conception',sources:[sources.transfer],
        lines:['Choisissez deux planètes pour estimer le temps de vol et le prochain alignement dans le modèle circulaire.']};
      return mission?{title:mission.name,object:mission.name,lines:[mission.launch,mission.objective,mission.milestone],route:'/missions',
        sources:[{name:'NASA',url:'https://science.nasa.gov/mission/'+mission.path+'/'}]}:
        {title:'Missions documentées',lines:missions.map(m=>m.name),route:'/missions'};
    }},
    {name:'Cosmology',match:/cosmolog|big bang|inflation|premieres etoiles|reionisation|fond diffus|univers primordial/,run:async t=>{
      const {UniverseHistoryEngine}=await import('../timeline/history');
      const eras=this.injector.get(UniverseHistoryEngine).eras;
      const era=eras[/fond diffus/.test(t)?2:/premieres etoiles/.test(t)?3:/reionisation/.test(t)?4:0];
      return {title:era.title,route:'/chronologie',lines:[era.basis+' · '+era.when,era.text,era.limit],sources:[era.source]};
    }},
    {name:'Astrophotography',match:/astrophoto|photograph|temps de pose|focale/,run:async ()=>{
      const {PhotographyService}=await import('../photography/photography.service');
      const photography=this.injector.get(PhotographyService),prefs=photography.prefs.value();
      return {title:'Préparer une prise de vue',route:'/photo',sources:[sources.engine],lines:[
        'Règle indicative des 500 · '+photography.exposure().toFixed(2)+' s pour '+prefs.focal+' mm et un facteur de '+prefs.crop+'.',
        'Sans suivi, à ajuster selon la taille des pixels et la déclinaison. Nuit astronomique sans Lune au-dessus de l’horizon, météo exclue.',
        ...photography.darkWindows().map(w=>this.context.time.format(w.start,'stamp')+' → '+this.context.time.format(w.end,'stamp'))]};
    }},
    {name:'Observatory',match:/observatoire|instrument|telescope|campagne/,run:async ()=>{
      const {NetworkStore}=await import('../network/network');
      const net=this.injector.get(NetworkStore);
      return {title:'Observatoire local',route:'/reseau',lines:[
        this.context.location.label(),net.instruments().length+' profils instrumentaux · '+net.campaigns().length+' campagnes locales.',
        'Inventaire déclaré sur cet appareil. Aucun pilotage physique.']};
    }},
    {name:'Scientific Data',match:/anomalie|serie temporelle|mon analyse|courbe de lumiere|signal astronomique/,run:()=>{
      const a=this.research.lastAnalysis();
      return {title:'Analyse exploratoire',route:'/decouverte',sources:[{name:'NIST · Z modifié',url:'https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm'}],lines:a?[a.source,new Date(a.created).toISOString(),a.method,...a.findings,a.uncertainty]:
        ['Aucune analyse dans cette session. Importez une courbe de lumière ou sélectionnez Kp dans le laboratoire.']};
    }}
  ];
  select(text:string){
    const selected=this.agents.filter(agent=>agent.match.test(text));
    const outsidePlanner=selected.some(agent=>agent.name==='Deep Space'||agent.name==='Exoplanet');
    return outsidePlanner?selected.filter(agent=>agent.name!=='Observation'):selected;
  }
}

@Injectable({providedIn:'root'})
export class ToolExecutionManager {
  private readonly registry=inject(AiAgentRegistry);
  private readonly local=inject(AstronomicalToolRegistry);
  private readonly formatter=inject(ResponseFormatter);
  async runAgents(question:string):Promise<Answer[]>{
    const text=normalize(question);
    const agents=this.registry.select(text);
    const parts:Answer[]=[];
    for(const agent of agents){
      try{
        const result=await agent.run(text);
        if(result&&!parts.some(other=>other.title===result.title))parts.push({...result,agents:[agent.name]});
      }catch{parts.push({title:agent.name,agents:[agent.name],lines:['Données indisponibles pour cet outil.']});}
    }
    if(!parts.length){
      const fallback=this.local.execute(text);
      if(fallback)parts.push(fallback);
    }
    return parts;
  }
  async execute(question:string):Promise<Answer|null>{
    const text=normalize(question);
    if(/rapport|bilan|resume de la nuit/.test(text)&&!/anomalie|mon analyse/.test(text))
      return this.local.execute(text);
    const parts=await this.runAgents(question);
    if(!parts.length)return null;
    if(parts.length===1)return parts[0];
    return {...this.formatter.report(parts),title:'Synthèse scientifique',agents:parts.flatMap(p=>p.agents??[]),route:parts[0].route,object:parts[0].object};
  }
}

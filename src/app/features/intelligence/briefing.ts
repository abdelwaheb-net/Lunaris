import { Injectable, computed, inject, signal } from '@angular/core';
import { NetworkStore } from '../network/network';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { Environment } from '../space-weather/environment';
import { OrbitalTrack } from '../satellites/satellites.service';
import { MissionStudies } from '../designer/studies';
import { Engineering } from '../engineering/design';
import { NearEarthObjectsService } from '../defense/near-earth.service';
import { archive } from '../defense/esa';
import { ResearchState, exportJson } from '../../core/research-state';
import { DocumentInput } from '../../core/workspace';
import { minute } from '../../core/config';
import { direction } from '../../core/ephemeris';
import { Body, Observer } from 'astronomy-engine';
import { Citation, sources } from '../../core/science-data';

interface Finding {result:string;advice:string;source:string;citation?:Citation}
interface Agent {name:string;run:()=>Finding}
interface Report{
  created:number;target:string;goals:string[];at:number;site:string;findings:(Finding&{agent:string})[];limits:string;
}

@Injectable({providedIn:'root'})
export class Briefing{
  readonly network=inject(NetworkStore);
  private readonly clock=this.network.planner.time;
  private readonly track=inject(OrbitalTrack);
  private readonly space=inject(SpaceWeatherService);
  private readonly environment=inject(Environment);
  private readonly studies=inject(MissionStudies);
  private readonly lab=inject(Engineering);
  private readonly defense=inject(NearEarthObjectsService);
  private readonly science=inject(ResearchState);
  readonly id=signal('');
  readonly mission=computed(()=>this.network.campaigns().find(c=>c.id===this.id()));
  readonly objective=signal('');
  readonly reports=signal<Report[]>([]);
  readonly selected=signal<Report|null>(null);
  readonly at=computed(()=>this.mission()?.at??this.clock.minute());
  readonly site=computed(()=>this.mission()?.site??this.clock.place());
  readonly tasks=computed(()=>this.mission()?.goals.map(g=>g.name)??this.objective().split('\n').map(s=>s.trim()).filter(Boolean));
  readonly agents:Agent[]=[
    {name:'Planification de mission',run:()=>{
      const c=this.mission();
      return {result:c?c.mode+' · '+c.goals.filter(g=>g.done).length+'/'+c.goals.length+' objectifs terminés · '+(1+(c.partners?.length??0))+' sites':'Objectifs libres, sans réservation',
        advice:this.at()<this.clock.minute()?'Étude rétrospective. Vérifier les journaux de session.':'Confirmer la date et les responsables avec chaque site.',source:'Campagnes locales'};
    }},
    {name:'Intelligence satellitaire',run:()=>{
      const o=this.track.orbit.data(),p=this.track.at(this.at());
      return {result:o&&p?o.name+' · position SGP4 estimée '+p.coord.map(n=>n.toFixed(3)+'°').join(', ')+' · '+p.altitude.toFixed(1)+' km':'Pas de position exploitable pour la date.',
        source:o?o.source+' · référence '+new Date(o.epoch).toISOString():'Aucun jeu chargé',
        advice:'Vérifier les éléments et les passages locaux. Aucune télémétrie déduite.'};
    }},
    {name:'Mécanique orbitale',run:()=>{
      const [a,b]=this.studies.flights();
      return {result:a?a.name+' · '+a.days.toFixed(2)+' j'+(b?' · écart de durée avec '+b.name+' = '+(a.days-b.days).toFixed(2)+' j':''):'Aucun transfert enregistré.',
        source:'Derniers scénarios de Mission Designer, indépendants de la campagne.',
        advice:a?'Comparer uniquement des hypothèses et des destinations compatibles.':'Enregistrer des scénarios dans le concepteur.'};
    }},
    {name:'Météo spatiale',run:()=>{
      const k=this.space.latest(),w=this.environment.wind.data()?.at(-1);
      return {result:[k?'Kp '+k.value+' · '+new Date(k.time).toISOString():'Kp inconnu',
        w?'Vent '+w.value+' km/s · '+new Date(w.time).toISOString():'Vent inconnu'].join(' · '),
        advice:!k||this.space.stale()||!w||Date.now()-w.time>30*minute?'Actualiser les mesures et consulter les bulletins.':'Consulter les avis officiels. Aucune extrapolation à la date de mission.',
        source:'NOAA SWPC · derniers relevés chargés',citation:sources.kp};
    }},
    {name:'Observatoires',run:()=>{
      const c=this.mission();
      const unavailable=c?.gearIds?.filter(id=>!this.network.instruments().some(i=>i.id===id&&i.status==='Disponible'));
      return {result:c?c.gear.length+' équipements planifiés · '+(unavailable?.length??'état inconnu')+' indisponibles':'Aucun inventaire associé à une mission.',
        source:'Profils déclaratifs',advice:unavailable?.length?'Replanifier ou remplacer le matériel indisponible.':'Valider sur place la disponibilité et les conditions météo.'};
    }},
    {name:'Observation terrestre',run:()=>{
      const p=this.site(),sun=direction(Body.Sun,this.at(),new Observer(p.latitude,p.longitude,p.elevation??0),false);
      return {result:'Hauteur géométrique solaire au site · '+sun.altitude.toFixed(2)+'°',
        advice:sun.altitude>=0?'Éclairage diurne. Tenir compte de la lumière ambiante.':'Vérifier la hauteur de la cible et les nuages.',
        source:'Calcul local à la date choisie',citation:sources.engine};
    }},
    {name:'Défense planétaire',run:()=>{
      const loaded=this.defense.feed.data(),day=new Date(this.at()).toISOString().slice(0,10);
      const hits=(loaded?.rows??archive).filter(r=>r.date.startsWith(day));
      return {result:hits.length+' passages au calendrier pour le jour '+day+' · '+hits.slice(0,4).map(r=>r.name).join(', '),
        source:loaded?'JPL CAD · '+loaded.received:'Extrait ESA / NASA du 18 décembre 2026',citation:loaded?sources.cad:sources.sentry,
        advice:'Sélection partielle par jour publié. Aucune conclusion sur un risque ou une collision.'};
    }},
    {name:'Ingénierie spatiale',run:()=>{
      const d=this.lab.records()[0];
      return {result:d?d.name+' · '+d.metrics.mass.toFixed(2)+' kg · bilan '+d.metrics.balance.toFixed(2)+' Wh/orbite':'Aucun concept mémorisé.',
        source:'Dernier budget conceptuel indépendant',advice:d?.metrics.flags.join(' ')||'Vérifier les hypothèses de dimensionnement avant toute décision.'};
    }},
    {name:'Analyse scientifique',run:()=>{
      const a=this.science.lastAnalysis();
      return {result:a?a.findings.join(' '):'Aucun résumé transmis par les laboratoires.',source:a?a.source+' · '+new Date(a.created).toISOString():'Session locale',
        advice:a?.uncertainty??'Contrôler les unités, la provenance et la qualité des fichiers.'};
    }}
  ];
  readonly enabled=signal(this.agents.map(a=>a.name));
  toggle(name:string){this.enabled.update(list=>list.includes(name)?list.filter(n=>n!==name):[...list,name]);}
  refresh(){this.space.refreshKp();this.space.refresh('alerts');this.environment.read('wind');this.environment.read('mag');}
  generate(){
    if(!this.tasks().length||!this.enabled().length)return;
    const findings=this.agents.filter(a=>this.enabled().includes(a.name)).map(a=>{
      try{return {agent:a.name,...a.run()};}
      catch{return {agent:a.name,result:'Analyse indisponible',source:'Erreur locale',advice:'Vérifier les données du module.'};}
    });
    const report:Report={created:Date.now(),at:this.at(),site:this.site().city,target:this.mission()?.title??'Étude libre',
      goals:this.tasks(),findings,limits:'Synthèse locale déterministe. Les dernières données disponibles peuvent avoir des dates différentes. Validation humaine indispensable.'};
    this.reports.update(list=>[report,...list].slice(0,12));this.selected.set(report);
  }
  readonly capture=():DocumentInput=>{
    const r=this.selected()!;
    return {title:r.target,kind:'Rapport',summary:r.findings.map(f=>f.agent+' · '+f.result).join('\n'),method:'Analyse de contraintes par outils sélectionnés',
      limits:r.limits,citations:r.findings.flatMap(f=>f.citation?[f.citation]:[]),data:r};
  };
  download(){exportJson('lunaris-mission',this.selected());}
}

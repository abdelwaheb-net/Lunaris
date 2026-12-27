import { scientificSources } from '../universal/sources';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { config } from '../../core/config';
import { sources } from '../../core/science-data';
import { TELESCOPE } from '../community/programs';
import { eventURL } from '../lab/gwosc';
import { LunarisText } from '../../core/lunaris-text';

@Component({
  selector:'app-integrations',imports:[RouterLink],
  template:`
    <section class="panel stack">
      <div class="row between"><h2>{{l('Data sources')}}</h2><a routerLink="/echange">{{ui.labels()['echange']}} ↗</a></div>
      @if(ui.index()===0){<p>Les modes d’accès indiquent la configuration de cette installation. Chaque module signale les erreurs lors de la récupération des données.</p>}
      <div class="grid">
        @for(feed of feeds;track feed.name){
          <article class="rule">
            <a [href]="feed.url" target="_blank" rel="noopener noreferrer">{{ feed.name }} ↗</a>
            @if(ui.index()===0){<p>{{ feed.mode }}</p>}
            @else {<details><summary>{{l('Original notes')}} · FR</summary><p dir="ltr" lang="fr">{{feed.mode}}</p></details>}
            <a [routerLink]="feed.route">{{ui.labels()[feed.route.slice(1)]}} ↗</a>
          </article>
        }
      </div>
      <details><summary>{{l('External catalogues')}}</summary>
        @if(ui.index()===0){<p>Ouvrez le portail pour effectuer vos recherches. Importez les données autorisées dans les formats pris en charge ou conservez une référence dans un projet.</p>}
        <div class="row">@for(portal of portals;track portal.url){
          <a class="btn" [href]="portal.url" target="_blank" rel="noopener noreferrer">{{ portal.name }} ↗</a>
        }</div>
      </details>
      <details><summary>{{l('Provider documentation')}}</summary>
        @if(ui.index()===0){<p>Repères de consultation. Vérifiez les conditions en vigueur pour le produit et la version utilisés.</p>}
        @for(item of catalogue;track item.name){
          <article class="rule">
            <b>{{ item.name }}</b>
            <details [open]="ui.index()===0"><summary>{{l('Original notes')}} · FR</summary>
              <div lang="fr" dir="ltr"><p>{{ item.method }}</p><p>{{ item.freshness }}</p><p>{{ item.terms }}</p></div>
            </details>
            <a [href]="item.url" target="_blank" rel="noopener noreferrer">{{l('Provider documentation')}} ↗</a>
          </article>
        }
      </details>
      <div><h3>{{l('Service status')}}</h3>
        @for(service of services;track service.title){
          <div class="row rule between"><span>{{ ui.index()===0?service.title:serviceNames()[$index] }}</span>
            <span class="tag">{{l(service.enabled?'Configured':'Not configured')}}</span></div>
        }
        @if(ui.index()===0){<small>Secrets et autorisations gérés côté serveur. Le pont instrumental est limité à la lecture.</small>}
      </div>
    </section>`
})
export class IntegrationsComponent{
  readonly ui=inject(LunarisText);
  readonly l=this.ui.label;
  serviceNames(){
    const d=this.ui.labels();
    return [d['calculs'],d['federation'],d['echange'],d['assistant'],d['projets'],'ASCOM / INDI / Alpaca'];
  }
  private readonly bridge=inject(TELESCOPE,{optional:true});
  readonly catalogue=scientificSources;
  readonly feeds=[
    {name:'NASA · GCN',url:'https://gcn.nasa.gov/circulars',mode:'Import de circulaires JSON à vérifier sur le portail.',route:'/evenements'},
    {name:'NASA Image and Video Library',url:'https://images.nasa.gov/',mode:'Recherche des images de mission sur demande.',route:'/missions'},
    {name:'CelesTrak · GP',url:'https://celestrak.org/NORAD/documentation/gp-data-formats.php',mode:'Éléments publics par NORAD ou groupe, TLE local et calcul SGP4.',route:'/satellites'},
    {name:'Space-Track',url:'https://www.space-track.org/documentation',mode:'Compte et conditions spécifiques. Consultation externe uniquement.',route:'/satellites'},
    {name:'NOAA · RTSW',url:'https://www.swpc.noaa.gov/products/real-time-solar-wind',mode:'Mesures du vent solaire et du champ interplanétaire.',route:'/meteo'},
    {...sources.sentry,mode:config.gateway?'Passerelle de l’opérateur, catalogue en lecture seule.':'Consultation externe, passerelle à configurer.',route:'/defense'},
    {...sources.exoplanets,mode:'PS · extrait TRAPPIST-1 et TAP sur demande. PSCompPars · extrait et actualisation du catalogue.',route:'/recherche'},
    {...sources.weather,mode:'Prévisions publiques pour le site choisi.',route:'/reseau'},
    {...sources.kp,mode:'Activité géomagnétique · flux public.',route:'/meteo'},
    {...sources.launches,mode:'Calendrier public, dates susceptibles de changer.',route:'/missions'},
    {...sources.cad,mode:config.gateway?'Passages par la passerelle de l’opérateur.':'Actualisation des passages par passerelle à configurer.',route:'/defense'},
    {name:'ESA · NEOCC',url:'https://neo.ssa.esa.int/',mode:'Extrait daté, aucune veille en continu.',route:'/defense'},
    {name:'Crossref · notices DOI',url:'https://www.crossref.org/documentation/retrieve-metadata/rest-api/',mode:'Recherche publique sur confirmation. Résumés et listes de références selon les dépôts.',route:'/investigation'},
    {name:'GWOSC · GW150914',url:eventURL,mode:'Import manuel du fichier public H1 ou L1, V2, 32 s à 4 096 Hz.',route:'/signaux'}
  ];
  readonly portals=[sources.simbad,
    {name:'NASA ADS',url:'https://ui.adsabs.harvard.edu/'},{name:'arXiv',url:'https://arxiv.org/'},
    {name:'OpenAlex',url:'https://openalex.org/'},
    {name:'CDS · VizieR',url:'https://vizier.cds.unistra.fr/cgi-bin/VizieR'},
    {name:'Gaia Archive',url:'https://gea.esac.esa.int/archive/'},
    {name:'MAST',url:'https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html'}
  ];
  readonly services=[
    {title:'Calcul scientifique distant',enabled:!!config.computing},
    {title:'Fédération et espaces privés',enabled:config.federation},
    {title:'Passerelle scientifique',enabled:!!config.gateway},
    {title:'Assistant génératif et recherche documentaire',enabled:!!config.assistant},
    {title:'Partage avec un groupe',enabled:!!config.collaboration},
    {title:'Télémétrie ASCOM, INDI ou Alpaca',enabled:!!this.bridge||config.telemetry}
  ];
}

import { OverviewComponent } from '../universal/overview.component';
import { ResearchOverviewNineComponent } from '../investigation/overview.component';
import { ConsoleComponent } from '../cosmic/console.component';
import { PulseComponent } from './pulse.component';
import { Provenance } from '../../core/provenance';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { navigation } from '../../core/navigation';
import { navigationLabels } from '../../core/navigation-labels';
import { PreferencesService } from '../../core/preferences.service';
import { save, stored } from '../../core/remote';
import { registry, SyncLedger } from '../../core/registry';
import { SolarCalculationsService, EphemerisService } from '../../core/luminaries.service';
import { config, minute } from '../../core/config';
import { ResearchState } from '../../core/research-state';
import { EarthMapComponent, MapPoint } from '../../shared/earth-map.component';
import { NetworkStore } from '../network/network';
import { NotificationService } from '../notifications/notifications.service';
import { SatellitesService } from '../satellites/satellites.service';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { Environment } from '../space-weather/environment';
import { Briefing } from '../intelligence/briefing';

const widgets=['Investigations','Expériences','Réseau','Planisphère','Chronologie','Sources','Activité'];
function preference(key:string,options:readonly string[],defaults:string[]){
  const list=stored(key);
  return Array.isArray(list)?options.filter(x=>list.includes(x)):defaults;
}

@Component({
  imports:[OverviewComponent,ResearchOverviewNineComponent,ConsoleComponent,PulseComponent,RouterLink,EarthMapComponent],
  template:`
  <main class="module stack command">
    <header>
      <div class="row between">
        <div><p class="kicker">Lunaris 10.0 · The Universal Intelligence Civilization</p>
          <h1>Centre de contrôle</h1><p>{{ time.format(time.now(),'date') }} · {{ site().city }} · {{ site().timezone }} · {{ time.format(time.now(),'clock') }}</p></div>
        <div class="row">
          <button (click)="settings.set(!settings())" [attr.aria-expanded]="settings()">Personnaliser</button>
          <a routerLink="/astronomie" class="btn primary">Tableau astronomique ↗</a>
        </div>
      </div>
      <div class="row" aria-label="Favoris">
        @for(item of favorites();track item.path){<a class="chip" [routerLink]="'/'+item.path">{{ titles()[item.path]??item.title }} ↗</a>}
      </div>
    </header>
    @if(settings()){
      <section class="panel stack"><h2>Widgets et raccourcis</h2>
        <div class="row">@for(w of widgets;track w){<button [attr.aria-pressed]="show(w)" (click)="toggle(w,false)">{{ w }}</button>}</div>
        <details><summary>Favoris de navigation</summary>
          <div class="row">@for(r of choices;track r.path){<button [attr.aria-pressed]="pinned().includes(r.path)" (click)="toggle(r.path,true)">{{ titles()[r.path]??r.title }}</button>}</div>
        </details>
        @if(temporary()){<small>Configuration temporaire dans cet onglet.</small>}
      </section>
    }
    <app-universal-overview/>
    @if(show('Investigations')){<app-research-overview-nine/>}
    @if(show('Expériences')){<app-experiments/>}
    @if(show('Réseau')){<app-pulse/>}
    <section class="metrics">
      <a class="panel" routerLink="/meteo"><span>Activité solaire · GOES</span>
        @if(weather.flares.data()?.[0];as flare){<b>{{ flare.title }}</b><small>{{ time.format(flare.time,'stamp') }}</small>}
        @else {<b>—</b><small>{{ state[weather.flares.status()] }}</small>}</a>
      <a class="panel" routerLink="/meteo"><span>Géomagnétisme · Kp</span>
        @if(weather.latest();as k){<b>{{ k.value }} / 9</b><small>{{ weather.stale()?'Ancien · ':'' }}{{ time.format(k.time,'stamp') }}</small>}
        @else {<b>—</b><small>{{ state[weather.kp.status()] }}</small>}</a>
      <a class="panel" routerLink="/reseau"><span>Observatoires</span><b>{{ net.sites().length }} sites</b><small>{{ net.here().length }} instruments ici · déclarés</small></a>
      <a class="panel" routerLink="/alertes"><span>Notifications</span><b>{{ alerts.due().length }}</b><small>{{ alerts.agenda().length }} entrées dans l’agenda</small></a>
    </section>
    <div [class.split]="show('Planisphère')&&show('Chronologie')" class="work">
      @if(show('Planisphère')){
        <article class="panel stack geo">
          <div class="row between"><h2>Terre et orbites</h2><a routerLink="/jumeau">Globe 3D ↗</a></div>
          <app-earth-map [points]="points()" [path]="sat.path()" [night]="true" [focus]="focus()"/>
          <div class="row">
            <span class="tag">Site actif · rose, favoris · violet</span><span class="tag">Point subsolaire · or</span><span class="tag">SGP4 · cyan</span>
          </div>
          @if(track.orbit.data();as orbit){
            <p>{{ orbit.name }} · {{ orbit.source }} · époque {{ time.format(orbit.epoch,'stamp') }}</p>
            <small>{{ position()?'Position estimée à la minute. Marge d’erreur inconnue.':'Aucune estimation actuelle dans la limite de ±7 jours.' }}</small>
          } @else {<small>Éléments orbitaux · {{ state[track.orbit.status()] }}</small>}
          <div class="row">
            <button [disabled]="track.orbit.status()==='loading'" (click)="sat.load(track.object())">Charger {{ track.object().name }}</button>
            <a routerLink="/satellites">Catalogue · {{ track.history().length }} sélections →</a>
          </div>
        </article>
      }
      @if(show('Chronologie')){
        <article class="panel stack">
          <div class="row between"><h2>Chronologie</h2>
            <select #kind aria-label="Filtrer la chronologie" (change)="filter.set(kind.value)">
              <option value="">Tout</option><option>Agenda</option><option>Campagnes</option><option>Travaux</option><option>Calculs</option>
            </select></div>
          <div class="rail">@for(e of timeline();track $index){
            <a [routerLink]="e.link"><small class="mono">{{ time.format(e.time,'stamp') }} · {{ e.category }}</small>
              <b>{{ e.title }}</b></a>
          } @empty {<p>Aucune entrée dans cette sélection.</p>}</div>
          <a routerLink="/pilotage">Planifier une campagne →</a>
        </article>
      }
    </div>
    @if(show('Sources')){
      <article class="panel stack">
        <div class="row between"><h2>Environnement spatial</h2>
          <div class="row"><button (click)="refresh()">Actualiser NOAA</button><a routerLink="/echange">Toutes les sources →</a></div>
        </div>
        <div class="row">
          @for(r of feeds;track r[0]){<a class="tag" [routerLink]="r[4]">{{ r[2] }} · {{ state[log.latest()[r[0]]?.state??'idle'] }}</a>}
        </div>
        @if(environment.wind.data()?.at(-1);as wind){
          <p>Vent solaire mesuré · {{ wind.value }} km/s · {{ wind.source }} · {{ time.format(wind.time,'stamp') }}
            {{ time.now()-wind.time>stale?'· relevé ancien':'' }}</p>
        }
        <small>Les états décrivent le dernier chargement dans cet onglet. Les relevés peuvent être différés ou mis en cache.</small>
      </article>
    }
    @if(show('Activité')){
      <div class="grid">
        <article class="panel"><p class="kicker">Missions · suivi manuel</p><h2>{{ net.campaigns().length }} campagnes</h2>
          <p>{{ flight() || 'Aucune mission à venir.' }}</p><a routerLink="/pilotage">Journal des opérations →</a></article>
        <article class="panel"><p class="kicker">Intelligence locale</p><h2>{{ ai.agents.length }} agents de mission</h2>
          <p>{{ ai.reports().length }} revues dans cet onglet · {{ research.lastAnalysis()?.source||'aucun résumé scientifique chargé' }}</p>
          <a routerLink="/intelligence">Revue de mission →</a></article>
        <article class="panel"><p class="kicker">Projet actif · {{ sharing }}</p><h2>{{ net.projects.active()?.name||'Aucun projet' }}</h2>
          <p>{{ net.projects.documents().length }} ressources locales · {{ contributions() }} contributions importées</p>
          <a routerLink="/projets">Espace collaboratif →</a></article>
      </div>
    }
  </main>`,
  styles:[`
    .command{--line:#8cb5ff32}.command h2{margin:0}.chip{border:1px solid var(--line);border-radius:9px;padding:7px 12px;font-size:13px;background:#121f3a}
    .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .metrics a{display:grid;gap:8px;background:radial-gradient(ellipse at 110% 0,#199abd29,transparent 78%),#0e1930;border-radius:16px;color:#d1dffa}
    .metrics a:nth-child(2n){background:radial-gradient(ellipse at 110% 0,#794ac840,transparent 78%),#10162f}
    .metrics a:hover,.chip:hover{border-color:#69cddb;text-decoration:none}
    .metrics span{font-size:13px}.metrics b{font:500 clamp(18px,2vw,31px) 'DM Mono',monospace;letter-spacing:-.05em;color:#e7fbff;overflow-wrap:anywhere}
    .geo{background:linear-gradient(135deg,#102341,#0c1024)}.rail{overflow:auto;max-height:430px;padding:3px 6px}.rail a{display:grid;gap:5px;padding:3px 0 18px 20px;margin-left:6px;border-left:1px solid #476080;position:relative}
    .rail a:before{content:'';position:absolute;left:-5px;top:9px;height:9px;width:9px;border-radius:50%;background:#73e2ee;box-shadow:0 0 10px #60deff88}
    .rail b{font-size:14px;color:#e2eeff;overflow-wrap:anywhere}.work:empty{display:none}details .row{margin-top:15px}
    @media(max-width:1120px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:460px){.metrics{gap:8px}.metrics a{padding:12px}.metrics span{font-size:12px}}
  `]
})
export class CommandComponent{
  private readonly provenance=inject(Provenance);
  readonly net=inject(NetworkStore);
  readonly alerts=inject(NotificationService);
  readonly log=inject(SyncLedger);
  readonly state=this.log.labels;
  readonly ai=inject(Briefing);
  readonly research=inject(ResearchState);
  readonly environment=inject(Environment);
  readonly weather=inject(SpaceWeatherService);
  readonly sat=inject(SatellitesService);
  readonly track=this.sat.track;
  readonly time=inject(EphemerisService).time;
  readonly site=this.time.place;
  private readonly solar=inject(SolarCalculationsService);
  private readonly prefs=inject(PreferencesService);
  readonly sharing=config.collaboration?'serveur configuré':'partage par fichier';
  readonly stale=30*minute;
  readonly settings=signal(false);
  readonly temporary=signal(false);
  readonly widgets=widgets;
  private readonly v6=preference('widgets6',widgets.slice(3),widgets.slice(3));
  private readonly v7=preference('widgets7',widgets.slice(2),['Réseau',...this.v6]);
  private readonly v8=preference('widgets8',widgets.slice(1),['Expériences',...this.v7]);
  readonly visible=signal(preference('widgets9',widgets,['Investigations',...this.v8]));
  readonly filter=signal('');
  readonly choices=navigation.filter(r=>r.path!=='');
  readonly pinned=signal(preference('pins6',this.choices.map(r=>r.path),['jumeau','satellites','intelligence','projets','recherche']));
  readonly favorites=computed(()=>this.choices.filter(r=>this.pinned().includes(r.path)));
  readonly titles=computed(()=>navigationLabels[this.prefs.value().locale].destinations);
  readonly feeds=registry.filter(r=>['kp','wind','mag','flares','alerts','aurora'].includes(r[0]));
  readonly focus=computed<[number,number]>(()=>[this.site().latitude,this.site().longitude]);
  readonly position=computed(()=>this.track.at(this.time.minute()));
  readonly points=computed<MapPoint[]>(()=>{
    const site=this.site(),sun=this.solar.subsolarPoint(new Date(this.time.minute())),p=this.position();
    const rows:MapPoint[]=[{coordinates:this.focus(),name:site.city,color:'#ff86af'},
      {coordinates:[sun.declination,sun.longitude],name:'Point subsolaire calculé',color:'#ffbe4a'}];
    for(const s of this.net.sites().slice(1))rows.push({coordinates:[s.latitude,s.longitude],name:s.city+' · site déclaré',color:'#bc96ff'});
    if(p)rows.push({coordinates:p.coord,name:this.track.object().name+' · SGP4',color:'#70f9ff'});
    return rows;
  });
  readonly contributions=computed(()=>this.net.projects.documents().filter(d=>d.kind==='Contribution').length);
  readonly flight=computed(()=>this.net.campaigns().find(c=>c.at>=this.time.minute())?.title);
  readonly timeline=computed(()=>{
    const since=this.time.minute()-24*60*minute;
    return [...this.provenance.entries().map(e=>({time:e.at,title:e.domain+' · '+e.title,category:'Calculs',link:'/provenance'})),
      ...this.net.campaigns().map(c=>({time:c.at,title:c.mode+' · '+c.title,category:'Campagnes',link:'/pilotage'})),
      ...this.alerts.agenda().map(e=>({...e,category:'Agenda'})),
      ...this.net.projects.documents().map(d=>({time:d.created,title:d.title,category:'Travaux',link:'/projets'}))]
      .filter(e=>(!this.filter()||e.category===this.filter())&&(this.filter()||e.time>=since)).sort((a,b)=>a.time-b.time).slice(0,40);
  });
  show(w:string){return this.visible().includes(w);}
  toggle(w:string,favorite:boolean){
    const group=favorite?this.pinned:this.visible;
    group.update(list=>list.includes(w)?list.filter(x=>x!==w):[...list,w]);
    this.temporary.set(!save(favorite?'pins6':'widgets9',group()));
  }
  constructor(){this.weather.refreshKp();}
  refresh(){this.ai.refresh();this.environment.aurora();this.weather.refresh('flares');}
}

import { Component, Injectable, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ObservationPlanner } from '../../core/observation-planner.service';
import { ResearchState } from '../../core/research-state';
import { Remote, record } from '../../core/remote';
import { publicFeed } from '../../core/science-data';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { MissionControlService } from '../missions/missions.service';

// NASA PSCompPars · disc_pubdate descending, 2026-12-18 UTC
const archive=[
  {"pl_name":"HD 120056 b","hostname":"HD 120056","discoverymethod":"Astrometry","disc_year":2026,"disc_pubdate":"2026-12"},
  {"pl_name":"HD 131724 b","hostname":"HD 131724","discoverymethod":"Astrometry","disc_year":2026,"disc_pubdate":"2026-12"},
  {"pl_name":"HD 200297 b","hostname":"HD 200297","discoverymethod":"Astrometry","disc_year":2026,"disc_pubdate":"2026-12"},
  {"pl_name":"HD 26736 b","hostname":"HD 26736","discoverymethod":"Astrometry","disc_year":2026,"disc_pubdate":"2026-12"},
  {"pl_name":"HD 89703 b","hostname":"HD 89703","discoverymethod":"Astrometry","disc_year":2026,"disc_pubdate":"2026-12"},
  {"pl_name":"Kepler-1711 b","hostname":"Kepler-1711","discoverymethod":"Transit","disc_year":2021,"disc_pubdate":"2022-02"}
];
interface Discovery {name:string;date:string;method:string}
function parse(raw:unknown):Discovery[]{
  if(!Array.isArray(raw))return [];
  return raw.flatMap((r:unknown)=>record(r)&&typeof r['pl_name']==='string'&&typeof r['disc_pubdate']==='string'&&typeof r['discoverymethod']==='string'?
    [{name:r['pl_name'],date:r['disc_pubdate'],method:r['discoverymethod']}]:[]);
}
@Injectable({providedIn:'root'})
class DiscoveriesFeed{
  readonly feed=new Remote<Discovery[]>();
  readonly latest=computed(()=>this.feed.data()??parse(archive));
  refresh(){
    void this.feed.load(async signal=>{
      const rows=parse(await publicFeed('discoveries',signal));
      if(!rows.length)throw new Error();
      return rows;
    },35000);
  }
}

@Component({
  selector:'app-research-overview',imports:[RouterLink],
  template:`
    <section class="grid">
      <article class="panel">
        <p class="kicker">Publications de découverte</p>
        <h2>Exoplanètes récentes</h2>
        <small>NASA Exoplanet Archive · {{ news.feed.fetched()?'réception '+time.format(news.feed.fetched(),'stamp'):'extrait du 18 décembre 2026' }}</small>
        @for(d of news.latest().slice(0,3);track d.name){
          <a class="rule row between" [href]="link(d.name)" target="_blank" rel="noopener">{{ d.name }} ↗ <small>{{ d.method }} · {{ d.date }}</small></a>
        }
        @if(news.feed.status()==='error'){<p>Archive distante indisponible. Extrait local conservé.</p>}
        <button (click)="news.refresh()" [disabled]="news.feed.status()==='loading'">{{ news.feed.status()==='loading'?'Réception…':'Actualiser les publications' }}</button>
      </article>
      <article class="panel">
        <p class="kicker">Recommandation · 24 h</p>
        <h2>{{ planner.name() }}</h2>
        @if(planner.best();as best){
          <b class="metric">{{ time.format(best.time) }}</b>
          <p>Créneau calculé · {{ time.format(best.time,'date') }} · indice {{ best.score }}/100</p>
        }
        <p>{{ planner.recommendation() }}</p>
        <div class="rule"><small>NOAA Kp · {{ weather.latest()?(weather.stale()?'ancien relevé':'relevé disponible'):weather.kp.status()==='loading'?'en cours':'indisponible' }}</small></div>
        <a routerLink="/missions">Activité spatiale et lancements →</a>
        @if(missions.launch.data()?.[0];as launch){
          <p>Prévision · {{ launch.title }} · {{ launch.detail }}</p>
          <small>Launch Library 2 · reçu le {{ time.format(missions.launch.fetched(),'stamp') }}</small>
        } @else {
          <div class="row"><button [disabled]="missions.launch.status()==='loading'" (click)="missions.load('launch')">Consulter les lancements</button></div>
          @if(missions.launch.status()==='error'||missions.launch.status()==='empty'){<small>Aucune prévision disponible.</small>}
        }
      </article>
      <article class="panel">
        <p class="kicker">Mon observatoire</p><h2>Favoris et activité</h2>
        <div class="row">@for(name of state.favorites().slice(0,4);track name){
          <a class="tag" routerLink="/connaissances" [queryParams]="{objet:name}">★ {{ name }}</a>
        } @empty {<a routerLink="/connaissances">Choisir un objet favori →</a>}</div>
        <div class="rule"><a routerLink="/assistant">Universal Intelligence →</a>
          @if(state.assistant();as last){<p>{{ last.title }} · {{ time.format(last.time,'stamp') }}</p>}
          @else {<p>Aucune réponse dans cette session.</p>}</div>
        <a routerLink="/decouverte">Analyse scientifique →</a>
        @if(state.lastAnalysis();as last){<p>{{ last.findings[1] }}</p>}
        @else {<p>Importer une courbe de lumière ou explorer Kp.</p>}
      </article>
    </section>`,
  styles:[`.panel{background:radial-gradient(ellipse at 90% 0,#6653be24,transparent 70%),#0f1630}.row,.rule{margin-block:10px;font-size:14px}.rule{padding-block:10px 0}`]
})
export class ResearchOverviewComponent{
  readonly news=inject(DiscoveriesFeed);
  readonly missions=inject(MissionControlService);
  readonly state=inject(ResearchState);
  readonly weather=inject(SpaceWeatherService);
  readonly planner=inject(ObservationPlanner);
  readonly time=this.planner.time;
  link(name:string){return 'https://exoplanetarchive.ipac.caltech.edu/overview/'+encodeURIComponent(name);}
}

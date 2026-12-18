import { PlanetaryComponent } from './planetary.component';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { sources } from '../../core/science-data';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { MissionControlService,missions } from './missions.service';

@Component({
  imports:[PlanetaryComponent,FeedStatusComponent,RouterLink],
  template:`
  <main class="module stack">
    <div><p class="kicker">Des premières sondes aux prochaines fenêtres de tir</p><h1>Interplanetary Intelligence</h1>
      <a routerLink="/conception">Simuler un transfert interplanétaire →</a></div>
    <div class="row">
      @for(c of categories;track c){
        <button [attr.aria-pressed]="service.category()===c" (click)="filter(c)">{{ c||'Toutes' }}</button>
      }
    </div>
    <div class="split">
      <div class="panel stack">
        <h2>Chronologie des lancements</h2>
        @for(m of service.catalogue();track m.name){
          <button class="row between" [attr.aria-pressed]="service.selected()===m" (click)="service.selected.set(m)">
            <span class="mono">{{ m.launch }}</span> {{ m.name }}
          </button>
        }
      </div>
      @let m=service.selected();
      <article class="panel mission">
        <span class="tag">{{ m.category }}</span><h2 class="metric">{{ m.name }}</h2>
        <p>{{ m.objective }}</p><p>{{ m.milestone }}</p>
        <a [href]="'https://science.nasa.gov/mission/'+m.path+'/'" target="_blank" rel="noopener">Fiche NASA ↗</a>
        <p><small>Sélection documentaire du 18 décembre 2026 · état opérationnel non suivi</small></p>
      </article>
    </div>
    <app-planetary/>
    <div class="grid">
      @for(group of feeds;track group.key){
        @let feed=service[group.key];
        <section class="panel">
          <div class="row between"><h2>{{ group.title }}</h2>
            <button [disabled]="feed.status()==='loading'" (click)="service.load(group.key)">Actualiser</button>
          </div>
          <p><a [href]="group.provider.url" target="_blank" rel="noopener">{{ group.provider.name }}</a>
          @if(feed.fetched()){ · reçu {{ clock.format(feed.fetched(),'stamp') }} }</p>
          <app-feed-status [status]="feed.status()" (retry)="service.load(group.key)"/>
          @if(group.key==='launch'){<p>Dates prévisionnelles au plus tôt. Une précision au mois ou à l’année exclut tout horaire confirmé.</p>}
          @for(report of feed.data();track $index){
            <details class="rule"><summary>{{ report.title }}<br>
              <small>{{ dateLabel(report.time,report.precision) }} · {{ report.precision }} {{ report.source }}</small>
            </summary>
            <p>{{ report.detail || 'Détails indisponibles.' }}</p>
            @if(report.updated){<small>Mise à jour {{ clock.format(report.updated,'stamp') }}</small>}
            @if(report.url;as url){<a [href]="url" target="_blank" rel="noopener noreferrer"> Lire l’article ↗</a>}
            </details>
          }
        </section>
      }
    </div>
  </main>`,
  styles:[`.mission{background:radial-gradient(ellipse at 100% 0,#5e428647,transparent 75%),#101a34}
    .mission h2{margin-top:14px}summary{cursor:pointer}details p{padding-top:12px}section{overflow-wrap:anywhere}`]
})
export class MissionsComponent {
  readonly service=inject(MissionControlService);
  constructor(){
    const name=inject(ActivatedRoute).snapshot.queryParamMap.get('objet');
    const item=missions.find(m=>m.name===name);
    if(item){this.service.category.set('');this.service.selected.set(item);}
    this.service.ensure('launch');
    this.service.ensure('news');
  }
  readonly categories=['',...new Set(missions.map(m=>m.category))];
  readonly clock=inject(AstronomicalTimeService);
  dateLabel(ms:number|null,precision:string){
    if(ms===null)return 'Date indisponible';
    const iso=new Date(ms).toISOString();
    if(/year|quarter|half/i.test(precision))return iso.slice(0,4);
    if(/month/i.test(precision))return iso.slice(0,7);
    if(/day|week/i.test(precision))return iso.slice(0,10)+' UTC';
    return this.clock.format(ms,'stamp');
  }
  readonly feeds=[{key:'launch',title:'Prochains lancements',provider:sources.launches},
    {key:'news',title:'Actualités spatiales',provider:sources.news}] as const;
  filter(c:string){this.service.category.set(c);this.service.selected.set(this.service.catalogue()[0]);}
}

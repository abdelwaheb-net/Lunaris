import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchiveComponent } from '../../shared/archive.component';
import { Briefing } from './briefing';
import { NotificationService } from '../notifications/notifications.service';
import { SpaceWeatherService } from '../space-weather/space-weather.service';

@Component({
  imports:[RouterLink,ArchiveComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Mission Intelligence · aide à la décision</p><h1>Revue de mission</h1>
        <p>Les neuf agents lisent les données chargées et les choix locaux. Ils n’exécutent aucune commande matérielle.</p></header>
      <div class="split">
        <article class="panel stack">
          <label>Programme<select #choice (change)="ai.id.set(choice.value)"><option value="">Étude libre · site actif et heure actuelle</option>
            @for(c of ai.network.campaigns();track c.id){<option [value]="c.id" [selected]="ai.id()===c.id">{{ c.title }} · {{ c.mode }}</option>}</select></label>
          @if(!ai.mission()){<label>Objectifs, un par ligne<textarea #goals maxlength="1500" [value]="ai.objective()" (input)="ai.objective.set(goals.value)"></textarea></label>}
          <div class="row">@for(a of ai.agents;track a.name){
            <button (click)="ai.toggle(a.name)" [attr.aria-pressed]="ai.enabled().includes(a.name)">{{ a.name }}</button>
          }</div>
          <button class="primary" [disabled]="!ai.tasks().length||!ai.enabled().length" (click)="ai.generate()">Analyser les données chargées</button>
          <div class="row"><a routerLink="/pilotage">Planifier →</a><a routerLink="/assistant">Assistant astronomique →</a></div>
        </article>
        <aside class="panel stack">
          <h2>Veille du site actif</h2>
          <button (click)="ai.refresh()">Actualiser les sources NOAA</button>
          <small>Indice Kp · {{ state[weather.kp.status()] }} · bulletins {{ state[weather.alerts.status()] }}</small>
          @for(e of alerts.agenda().slice(0,5);track $index){
            <a [routerLink]="e.link">{{ stamp(e.time) }} · {{ e.title }}</a>
          } @empty {<p>Aucun événement chargé.</p>}
          <a routerLink="/meteo">État détaillé des mesures →</a>
        </aside>
      </div>
      @if(ai.selected();as r){
        <article class="panel stack">
          <span class="kicker">Rapport du {{ stamp(r.created) }} · {{ r.target }}</span>
          <h2>{{ r.site }} · {{ stamp(r.at) }}</h2>
          <ol>@for(g of r.goals;track $index){<li>{{ g }}</li>}</ol>
          @for(f of r.findings;track f.agent){
            <section class="rule"><b>{{ f.agent }}</b><p>{{ f.result }}</p><p>{{ f.advice }}</p><small>{{ f.source }}</small>
              @if(f.citation;as c){ <a [href]="c.url" target="_blank" rel="noopener">Source ↗</a>}</section>
          }
          <small>{{ r.limits }}</small><div class="row"><button (click)="ai.download()">Rapport JSON</button><app-archive [capture]="ai.capture"/></div>
        </article>
      }
      <div class="row">@for(r of ai.reports();track $index){<button (click)="ai.selected.set(r)">{{ r.target }} · {{ stamp(r.created) }}</button>}</div>
    </main>`
})
export class MissionIntelligenceComponent{
  readonly ai=inject(Briefing);
  readonly alerts=inject(NotificationService);
  readonly weather=inject(SpaceWeatherService);
  readonly state={idle:'non chargé',loading:'chargement',empty:'vide',error:'erreur',ready:'chargé'};
  stamp(t:number){return new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';}
}

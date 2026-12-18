import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TwinService } from './twin.service';
import { OrbitGlobeComponent } from '../satellites/orbit-globe.component';
import { CatalogComponent } from '../satellites/catalog.component';
import { EarthMapComponent } from '../../shared/earth-map.component';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { hour } from '../../core/config';
import { ScalesComponent } from './scales.component';

@Component({
  imports:[RouterLink,EarthMapComponent,FeedStatusComponent,ScalesComponent,CatalogComponent,OrbitGlobeComponent],providers:[TwinService],
  template:`
  <main class="module stack">
    <div><p class="kicker">Terre et espace · {{ clock.place().city }}</p><h1>Earth &amp; Space Digital Twin</h1></div>
    <div class="row"><button [attr.aria-pressed]="!cosmos()" (click)="cosmos.set(false)">Terre et satellites</button>
      <button [attr.aria-pressed]="cosmos()" (click)="cosmos.set(true)">Autres échelles 3D</button>
      @if(!cosmos()){<button [attr.aria-pressed]="globe()" (click)="globe.set(!globe())">{{ globe()?'Carte 2D':'Globe terrestre 3D' }}</button>}</div>
    <div class="row">
      <button (click)="step(-24)">− 24 h</button><button (click)="step(-1)">− 1 h</button>
      <input #date type="datetime-local" aria-label="Date locale" [value]="clock.input(model.at())" (change)="set(date.value)"/>
      <button (click)="step(1)">+ 1 h</button><button (click)="step(24)">+ 24 h</button>
      <button [attr.aria-pressed]="model.cursor()===null" (click)="model.cursor.set(null);error.set('')">Maintenant</button>
      <span class="tag">{{ model.cursor()===null?'Actualisé à la minute':model.at()>clock.now()?'Projection future':'Reconstitution' }} · {{ clock.place().timezone }}</span>
    </div>
    @if(error()){<p class="error">{{ error() }}</p>}
    @if(cosmos()){
      @defer (when cosmos()){<app-scales [at]="model.at()"/>}
      @placeholder {<p>Chargement de la scène…</p>}
      @error {<p>Scène 3D indisponible. <a routerLink="/espace-profond">Consulter l’atlas →</a></p>}
    } @else {
    @if(globe()){<app-orbit-globe [time]="model.at()" [field]="model.showField()?.points??[]"/>}
    @else {<app-earth-map [shade]="model.shade()" [points]="model.points()" [path]="model.path()"/>}
    <div class="row">
      @if(!globe()){
        <span class="warm">● Soleil</span><span style="color:#be9cff">● Lune</span>
        <span class="ok">● Aurores possibles</span>
      }
      <a routerLink="/observatoire">Globe et relief détaillés ↗</a>
    </div>
    <app-orbit-catalog/>
    <div class="grid">
      <article class="panel"><h2>Horizon local</h2>
        <p>Soleil {{ model.sky().sun.altitude.toFixed(1) }}° · Lune {{ model.sky().moon.altitude.toFixed(1) }}°</p>
        @for(e of model.events();track $index){<p><button (click)="model.cursor.set(e.time)">{{ clock.format(e.time) }}</button> {{ e.name }}</p>}
        <small>Astronomy Engine · points sous-solaires et sous-lunaires, nuit géométrique, éphémérides calculées</small>
      </article>
      <article class="panel"><h2>Orbite · {{ model.track.object().name }}</h2>
        <app-feed-status [status]="model.track.orbit.status()" (retry)="model.track.load(model.track.object())"/>
        @if(model.pass();as p){
          <b>{{ p.altitude.toFixed(1) }} km · {{ p.speed.toFixed(2) }} km/s</b><p>{{ p.coord[0].toFixed(2) }}°, {{ p.coord[1].toFixed(2) }}°</p>
        } @else {<p>Position indisponible pour cet instant.</p>}
        @if(model.track.orbit.data();as orbit){<small>{{ orbit.source }} · époque {{ clock.format(orbit.epoch,'stamp') }} · SGP4 ±7 jours, trace sur une période au plus</small>}
        <p><a routerLink="/satellites">Passages locaux →</a></p>
      </article>
      <article class="panel"><h2>NOAA · activité géomagnétique</h2>
        @if(model.kp();as kp){<p>Kp {{ kp.value }} · {{ clock.format(kp.time,'stamp') }}</p>}
        @else{<p>Aucun Kp publié pour cet intervalle.</p>}
        <app-feed-status [status]="model.field.status()" (retry)="model.update()"/>
        @if(model.field.data();as f){
          <p>Prévision OVATION · {{ clock.format(f.instant,'stamp') }}</p>
          <small>Observation {{ clock.format(f.observed,'stamp') }} · reçu {{ clock.format(model.field.fetched(),'stamp') }}</small>
          <p>{{ model.showField()?'Grille échantillonnée, visibilité locale non garantie.':'Couche masquée hors de l’échéance ±15 min.' }}</p>
          <button (click)="model.cursor.set(f.instant)">Voir l’échéance</button>
        }
      </article>
    </div>
    }
  </main>`
})
export class TwinComponent {
  readonly cosmos=signal(false);
  readonly model=inject(TwinService);
  readonly clock=this.model.time;
  readonly globe=signal(true);
  readonly error=signal('');
  step(n:number){this.choose(this.model.at()+n*hour);}
  set(input:string){try{this.choose(this.clock.parse(input));}catch{this.error.set('Heure locale invalide ou ambiguë.');}}
  private choose(t:number){
    if(t<Date.UTC(1900,0)||t>=Date.UTC(2101,0)){this.error.set('Choisissez un instant de 1900 à 2100.');return;}
    this.model.cursor.set(t);this.error.set('');
  }
}

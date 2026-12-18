import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { InstrumentTelemetry, NetworkStore } from './network';

@Component({
  imports:[RouterLink,FeedStatusComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Global Observatory Mesh · registre local</p><h1>Réseau d’observatoires</h1>
        <p>Choisissez la localisation dans la barre supérieure puis enregistrez le site. Le site actif pilote les calculs de Lunaris.</p></header>
      <section class="panel stack">
        <div class="row between"><h2>{{ net.site().city }} · {{ net.site().timezone }}</h2>
          <button (click)="net.places.bookmark()">Enregistrer ce site</button></div>
        <div class="grid">@for(p of net.sites();track $index){
          <button [attr.aria-pressed]="p===net.site()" (click)="net.site.set(p)">{{ p.city }} · {{ p.latitude.toFixed(4) }}°, {{ p.longitude.toFixed(4) }}°</button>
        }</div>
        <div class="row"><a class="btn primary" routerLink="/coordination">Coordonner les sites →</a><a routerLink="/reglages">Coordonnées et préférences →</a><a routerLink="/communaute">Historique et carnet photo →</a></div>
      </section>
      <div class="split">
        <article class="panel stack">
          <div class="row between"><h2>Visibilité sur 24 h</h2><button (click)="planner.feeds.refresh()">Envoyer le lieu à Open-Meteo</button></div>
          @if(planner.feeds.forecast.fetched()){<small><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · reçu {{ planner.time.format(planner.feeds.forecast.fetched(),'stamp') }}</small>}
          <app-feed-status [status]="planner.feeds.forecast.status()" (retry)="planner.feeds.refresh()"/>
          <div class="row">@for(t of net.targets;track t.id){
            <button [attr.aria-pressed]="planner.target()===t.id" (click)="planner.target.set(t.id)">{{ t.name }}</button>
          }</div>
          @if(planner.best();as b){
            <p class="kicker">Créneau estimé · {{ planner.name() }}</p>
            <b class="metric">{{ planner.time.format(b.time,'stamp') }}</b>
            <span>Hauteur {{ b.altitude.toFixed(1) }}° · azimut {{ b.azimuth.toFixed(1) }}°</span>
            @if(b.forecast;as f){<p>Open-Meteo · couverture {{ f.value.cloud??'—' }} % · humidité {{ f.value.humidity??'—' }} % · {{ planner.time.format(f.instant,'stamp') }}</p>}
            @else {<small>Calcul sans prévision locale.</small>}
          }
          <p>{{ planner.recommendation() }}</p>
          <div class="row"><a class="btn primary" routerLink="/pilotage">Organiser une campagne →</a>
            <a routerLink="/conditions">Toutes les fenêtres →</a></div>
        </article>
        <form class="panel stack" (submit)="$event.preventDefault();net.register(kind.value,name.value,profile.value)">
          <h2>Profil instrumental</h2>
          <label>Catégorie<select #kind><option>Télescope</option><option>Caméra</option><option>Monture</option><option>Accessoire</option></select></label>
          <label>Nom<input #name required maxlength="80"></label>
          <label>Configuration<textarea #profile required maxlength="300" placeholder="Ouverture, focale ou caractéristiques du capteur"></textarea></label>
          <button class="primary">Ajouter à {{ net.site().city }}</button>
          <small role="status">{{ net.message() }}</small>
        </form>
      </div>
      <section class="panel stack"><h2>Inventaire du site</h2>
        @for(i of net.here();track i.id){<div class="rule row between">
          <div><b>{{ i.kind }} · {{ i.name }}</b><p>{{ i.profile }} · {{ planner.time.format(i.updated,'stamp') }}</p></div>
          <label>État déclaré<select #s [value]="i.status" (change)="net.mark(i,s.value)"><option>Disponible</option><option>Maintenance</option><option>Indisponible</option></select></label>
        </div>} @empty {<p>Aucun instrument enregistré ici.</p>}
        <div class="row rule"><span class="kicker">Pont instrumental</span><span class="tag" role="status">{{ telemetry.status() }}</span></div>
        @if(telemetry.configured){
          <small>Instrument déterminé par le pont, indépendamment du site affiché. Relevé horodaté potentiellement ancien. Aucune commande physique.</small>
          <button [disabled]="telemetry.reading.status()==='loading'" (click)="telemetry.read()">Lire la télémétrie du pont configuré</button>
          <button (click)="telemetry.reading.clear()">Fermer la consultation</button>
          <app-feed-status [status]="telemetry.reading.status()" (retry)="telemetry.read()"/>
          @if(telemetry.reading.data();as v){<p>{{ v.device }} · {{ planner.time.format(v.observed,'stamp') }} · hauteur {{ v.altitude }}° · azimut {{ v.azimuth }}°</p>}
        } @else {<small>ASCOM, Alpaca et INDI · aucun pont authentifié configuré. Aucune commande physique disponible.</small>}
      </section>
    </main>`
})
export class NetworkComponent{
  readonly net=inject(NetworkStore);
  readonly telemetry=inject(InstrumentTelemetry);
  readonly planner=this.net.planner;
}

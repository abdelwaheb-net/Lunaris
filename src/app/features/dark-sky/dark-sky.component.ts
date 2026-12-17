import { Component, computed, inject, signal } from '@angular/core';
import { DarkSkyService } from './dark-sky.service';
import { EarthMapComponent, MapPoint, Pair } from '../../shared/earth-map.component';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { placeAt } from '../live-map/place-search';

@Component({
  imports:[EarthMapComponent,FeedStatusComponent],providers:[DarkSkyService],
  template:`
  <main class="module stack">
    <div class="row between">
      <div><p class="kicker">Sites d’observation</p><h1>Dark Sky</h1></div>
      <button (click)="night.set(!night())" [attr.aria-pressed]="night()">Lumières nocturnes · VIIRS 2012</button>
    </div>
    <app-earth-map [night]="night()" [points]="points()" [focus]="center()" [zoom]="6" (pick)="pick($event)" />
    <small>Choisir un point déplace l’observateur dans Lunaris. Les lumières vues depuis l’espace indiquent des sources d’éclairage en 2012. Elles ne mesurent pas la clarté actuelle du ciel au sol.</small>
    <div class="split">
      <article class="panel stack">
        <h2>Prévisions sur 24 h</h2>
        <p>Comparez le lieu actif et les cinq premiers favoris. Le calcul conserve pour chaque site l’heure la moins nuageuse avec le Soleil sous {{ sky.prefs.value().darkness }}°. Horaires dans le fuseau sélectionné.</p>
        <button (click)="sky.compare()" [disabled]="sky.forecast.status()==='loading'">Envoyer les coordonnées à Open-Meteo et comparer</button>
        <app-feed-status [status]="sky.forecast.status()" (retry)="sky.compare()"/>
        @for (site of sky.forecast.data();track $index) {
          <div class="rule"><b>{{ site.place.city }} · {{ site.cloud }} % de nuages</b>
          <p>{{ sky.time.format(site.time,'stamp') }} · Lune {{ site.moon.toFixed(1) }}°</p>
          <button (click)="sky.locations.selected.set(site.place)">Choisir ce site</button></div>
        }
        <a href="https://open-meteo.com/" target="_blank" rel="noopener">Prévisions Open-Meteo</a>
      </article>
      <article class="panel stack">
        @let here=sky.locations.selected();
        <h2>{{ here.city }}</h2>
        <p>{{ here.latitude.toFixed(4) }}°, {{ here.longitude.toFixed(4) }}° · {{ here.elevation == null?'Altitude inconnue':sky.prefs.distance(here.elevation/1000,3) }}</p>
        <button (click)="sky.locations.bookmark()">Ajouter aux favoris</button>
        <h3>Qualité photométrique</h3>
        @if (sky.configured) {
          <button (click)="sky.measure()">Consulter les mesures</button>
          <app-feed-status [status]="sky.reading.status()" (retry)="sky.measure()"/>
          @if (sky.reading.data();as r) { <p>{{ r.brightness }} mag/arcsec² · {{ r.source }} · {{ sky.time.format(r.timestamp,'stamp') }}</p> }
        } @else {<p>Aucune mesure de luminance du ciel configurée. Classe de Bortle indisponible.</p>}
      </article>
    </div>
  </main>`
})
export class DarkSkyComponent {
  readonly sky=inject(DarkSkyService);
  readonly night=signal(true);
  readonly center=computed<Pair>(()=>[this.sky.time.place().latitude,this.sky.time.place().longitude]);
  readonly points=computed<MapPoint[]>(()=>this.sky.sites().map((p,i)=>({
    coordinates:[p.latitude,p.longitude],name:p.city,color:i?'#b794fb':'#f19a30'
  })));
  pick([lat,lon]:Pair){this.sky.locations.selected.set(placeAt(lat,lon,'Site '+lat.toFixed(2)+'°, '+lon.toFixed(2)+'°'));}
}

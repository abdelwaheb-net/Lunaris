import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OrbitalTrack, groups, objects, Orbit, snapshot } from './satellites.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { hour } from '../../core/config';
import { exportJson } from '../../core/research-state';

@Component({
  selector:'app-orbit-catalog',imports:[RouterLink],
  template:`
    <section class="panel stack">
      <div class="row between"><h2>Catalogue orbital</h2><a routerLink="/echange">Sources et synchronisations →</a></div>
      <div class="row">
        @for(key of groups;track key){
          <button [disabled]="track.group.status()==='loading'" [attr.aria-pressed]="track.groupName()===key" (click)="track.loadGroup(key)">{{ key }}</button>
        }
        @if(track.group.data();as rows){<small>{{ rows.length }} jeux GP valides, époques individuelles.</small>}
        @if(track.group.status()==='loading'){<small role="status">Chargement du groupe…</small>}
        @if(track.group.status()==='error'){<small class="error">Groupe indisponible. Attendez avant de réessayer.</small>}
      </div>
      <div class="grid">
        <label>Nom ou NORAD chargé<input #q type="search" [value]="track.query()" (input)="track.query.set(q.value)" placeholder="ISS, Hubble, 25544…"></label>
        <form class="row" (submit)="$event.preventDefault();lookup(id.valueAsNumber)">
          <label>Autre numéro NORAD<input #id type="number" required min="1" max="999999999"></label>
          <button [disabled]="track.orbit.status()==='loading'">Interroger CelesTrak</button>
        </form>
      </div>
      <div class="row list">@for(o of track.choices();track o.id){
        <button [attr.aria-pressed]="track.object().id===o.id" (click)="track.load(o)">{{ o.name }} · {{ o.id }}</button>
      } @empty {<small>Aucune correspondance locale. Chargez un groupe ou utilisez son numéro NORAD.</small>}</div>
      @if(track.orbit.data();as o){
        <div class="rule">
          <h3>{{ o.name }} · NORAD {{ o.id }}</h3>
          <p>{{ o.source }} · {{ stamp(o.epoch) }} · {{ age().toFixed(1) }} h d’écart absolu avec maintenant</p>
          <p>Inclinaison {{ (o.satellite.inclo*180/pi).toFixed(3) }}° · excentricité {{ o.satellite.ecco.toFixed(6) }} · période moyenne ≈ {{ (2*pi/o.satellite.no).toFixed(2) }} min</p>
          <button (click)="download(o)">Exporter les éléments</button>
        </div>
      } @else if(track.orbit.status()==='loading'){<small role="status">Chargement des éléments…</small>}
      @else if(track.orbit.status()==='error'){<small class="error">Échec de lecture ou requêtes trop rapprochées. La saisie TLE reste disponible dans Satellites.</small>}
      <details><summary>Époques conservées · {{ track.epochs().length }}</summary>
        <div class="row">@for(o of track.epochs();track o.epoch){
          <button (click)="track.load(o,undefined,o)">{{ stamp(o.epoch) }} · {{ o.source }}</button>
        }</div>
      </details>
      <small>48 sélections au plus sur cet appareil. Cache public de 2 h. {{ track.temporary()?'Stockage temporaire.':'' }}
        SGP4 limité ici à ±7 jours de chaque époque. Les manœuvres et la traînée peuvent invalider une position plus tôt. Incertitude non quantifiée, aucune télémétrie.</small>
    </section>`,
  styles:[`.list{max-height:12rem;overflow:auto;padding:4px}.list button{font-size:12px}form{align-self:end}`]
})
export class CatalogComponent{
  readonly track=inject(OrbitalTrack);
  readonly groups=groups;
  readonly pi=Math.PI;
  private readonly clock=inject(AstronomicalTimeService);
  readonly age=computed(()=>Math.abs(this.clock.minute()-(this.track.orbit.data()?.epoch??0))/hour);
  constructor(){if(this.track.orbit.status()==='idle')void this.track.load(objects[0]);}
  lookup(id:number){void this.track.load({id,name:'NORAD '+id});}
  stamp(t:number){return new Date(t).toISOString();}
  download(o:Orbit){exportJson('lunaris-orbite',snapshot(o));}
}

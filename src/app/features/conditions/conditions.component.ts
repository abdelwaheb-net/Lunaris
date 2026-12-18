import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ObservationPlanner, targets } from '../../core/observation-planner.service';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { PreferencesService } from '../../core/preferences.service';

@Component({
  imports:[RouterLink,FeedStatusComponent],
  template:`
  <main class="module stack">
    <div><p class="kicker">Sky Intelligence · {{ time.place().city }} · Prochaines 24 heures</p><h1>Planifier une observation</h1></div>
    <div class="row">@for(t of targets;track t.id){
      <button [attr.aria-pressed]="plan.target()===t.id" (click)="plan.target.set(t.id)">{{ t.name }}</button>
    }</div>
    <div class="split">
      <article class="panel stack">
        <h2>{{ plan.name() }} · Meilleur échantillon</h2>
        @if(plan.best();as b) {
          <div class="row">
            <div class="dial" [style.--score]="(b.score??0)+'%'"><b>{{ b.score }}/100</b></div>
            <div><strong class="metric">{{ time.format(b.time,'stamp') }}</strong>
              <p>Azimut {{ b.azimuth.toFixed(1) }}° · Soleil {{ b.sun.toFixed(1) }}°</p>
              <span class="tag">{{ b.forecast?.value?.cloud!=null?'Nébulosité prévue incluse':'Sans prévision de nuages' }}</span>
            </div>
          </div>
          @for(c of b.criteria;track c.label){
            <div><div class="row between"><span>{{ c.label }}</span><small>{{ c.detail }}</small></div>
            <progress [value]="c.value" max="1"></progress></div>
          }
          @if(b.forecast;as w) {
            <p>Prévision {{ time.format(w.instant,'stamp') }} · humidité {{ w.value.humidity??'—' }} % · visibilité {{ w.value.visibility??'—' }} m</p>
          }
          @if(!hasReading(b.time)){<small>Sans mesure photométrique proche de l’instant.</small>}
        } @else {<p>Aucun échantillon compatible avec les seuils.</p>}
        <p>{{ plan.recommendation() }}</p>
        <details><summary>Comment lire le score ?</summary>
          <p>Indice indicatif, moyenne à poids égaux des critères disponibles. La hauteur utilise le sinus de l’angle.
          La lumière lunaire pénalise les autres cibles selon la fraction éclairée et le sinus positif de la hauteur lunaire.
          Le ciel dégagé vaut 100 % moins la nébulosité. Pour les autres cibles, une mesure proche (±1 h) est ramenée linéairement de 18 à 22 mag/arcsec².
          L’humidité et la visibilité sont informatives. Les indices ayant des critères différents sont peu comparables.</p>
        </details>
      </article>
      <section class="panel stack">
        <h2>Fenêtres · pas de 10 min</h2>
        <p>Soleil ≤ {{ prefs.value().darkness }}° · cible ≥ {{ prefs.value().minAltitude }}° · Astronomy Engine</p>
        @for(w of plan.windows();track w.start){
          <div class="rule"><strong>{{ time.format(w.start,'stamp') }} – {{ time.format(w.end) }}</strong>
          <p>Pic {{ time.format(w.best.time) }} · {{ w.best.score }}/100</p>
          <button (click)="calendar(w.start,w.end)">Exporter le créneau (.ics)</button></div>
        }
        <div class="row"><a routerLink="/reglages">Modifier les seuils →</a><a routerLink="/sites">Comparer les sites →</a></div>
        <button class="primary" (click)="feed.refresh()">Envoyer le lieu à Open-Meteo</button>
        <app-feed-status [status]="feed.forecast.status()" (retry)="feed.refresh()"/>
        @if(feed.forecast.fetched()){<small><a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> · reçu {{ time.format(feed.forecast.fetched(),'stamp') }}</small>}
        @if(feed.hasMeter){
          <button (click)="feed.measure()">Charger la mesure du site</button>
          <app-feed-status [status]="feed.brightness.status()" (retry)="feed.measure()"/>
          @if(feed.brightness.data();as m){<small>{{ m.source }} · {{ time.format(m.instant,'stamp') }}</small>}
        } @else {<small>Photométrie du ciel non configurée.</small>}
      </section>
    </div>
  </main>`,
  styles:[`article,section{align-content:start}progress{width:100%;accent-color:#8ca9ff;height:10px}
  .dial{width:124px;aspect-ratio:1;border-radius:50%;background:conic-gradient(#80e9df var(--score),#344471 0);padding:9px}
  .dial b{width:100%;height:100%;display:grid;place-items:center;background:#0c172f;border-radius:50%;font-size:21px}`]
})
export class ConditionsComponent {
  readonly plan=inject(ObservationPlanner);
  readonly prefs=inject(PreferencesService);
  readonly feed=this.plan.feeds;
  readonly time=this.plan.time;
  readonly targets=targets;
  calendar(start:number,end:number){
    const instant=(ms:number)=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
    const fields=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Lunaris//Observation//FR','BEGIN:VEVENT',
      'UID:'+crypto.getRandomValues(new Uint32Array(4)).join('-')+'@lunaris.local',
      'DTSTAMP:'+instant(Date.now()),'DTSTART:'+instant(start),
      ...(end>start?['DTEND:'+instant(end)]:[]),'SUMMARY:Lunaris - '+this.plan.name(),
      'END:VEVENT','END:VCALENDAR',''];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([fields.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    a.download='lunaris-observation.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  hasReading(t:number){const v=this.feed.brightness.data();return !!v && Math.abs(v.instant-t)<=3600000;}
}

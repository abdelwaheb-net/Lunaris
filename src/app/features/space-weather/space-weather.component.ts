import { Environment } from './environment';
import { EnvironmentComponent } from './environment.component';
import { Component, DestroyRef, inject } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { SpaceWeatherService } from './space-weather.service';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { minute } from '../../core/config';

@Component({
  imports:[FeedStatusComponent,EnvironmentComponent],
  template:`
    <main class="module stack">
      <div class="row between"><h1>Environnement spatial</h1><button (click)="refresh()">Actualiser</button></div>
      <div class="panel">
        <p class="kicker">Activité géomagnétique planétaire · NOAA SWPC</p>
        <app-feed-status [status]="weather.kp.status()" (retry)="weather.refreshKp(true)"/>
        @if (weather.latest();as kp) {
          <div class="row between"><b class="metric">Kp {{ kp.value }}</b>
            <small>{{ time.format(kp.time,'stamp') }} · {{ time.place().timezone }}</small></div>
          <div class="bars">
            @for (sample of weather.kp.data();track $index) {
              <i tabindex="0" [class.high]="sample.value>=5" [style.height.%]="sample.value/9*100"
                [attr.aria-label]="time.format(sample.time,'stamp')+' Kp '+sample.value"
                [title]="time.format(sample.time,'stamp')+' · Kp '+sample.value"></i>
            }
          </div>
          <div class="row between"><small>{{ time.format(weather.kp.data()?.[0]?.time,'stamp') }}</small><small>Kp · échelle 0–9</small></div>
          @if (weather.stale()) { <p class="error">Dernier relevé ancien. Activité actuelle inconnue.</p> }
          @else { <p>{{ kp.value>=5 ? 'Tempête géomagnétique possible. Les aurores peuvent s’étendre vers des latitudes plus basses.' :
            'Les aurores restent surtout favorisées aux hautes latitudes.' }} Kp seul ne prédit pas une aurore locale.</p> }
        }
      </div>
      <app-environment/>
      <div class="grid">
        @for (feed of feeds;track feed.key) {
          @let source = weather[feed.key];
          <article class="panel">
            <p class="kicker">{{ feed.provider }}</p><h2>{{ feed.title }}</h2>
            <app-feed-status [status]="source.status()" (retry)="weather.refresh(feed.key)"/>
            @for (event of source.data()?.slice(0,10);track $index) {
              <details class="rule"><summary>{{ event.title }}<br><small>{{ time.format(event.time,'stamp') }}</small></summary>
                <p>{{ event.detail || 'Aucun détail complémentaire transmis.' }}</p></details>
            }
            @if (source.fetched()) { <small>Dernier chargement · {{ time.format(source.fetched(),'stamp') }}</small> }
          </article>
        }
      </div>
      <small>Historique des bulletins, y compris les avis expirés. <a href="https://www.swpc.noaa.gov/" target="_blank" rel="noopener">NOAA SWPC</a>
        · <a href="https://ccmc.gsfc.nasa.gov/DONKI/" target="_blank" rel="noopener">NASA DONKI</a></small>
    </main>`,
  styles:[`.bars{display:flex;align-items:end;gap:3px;height:156px;background:repeating-linear-gradient(#99b3ff26 0 1px,transparent 1px 33.33%);margin:16px 0}
    i{flex:1;min-height:2px;border-radius:3px;background:linear-gradient(#84edee,#426aff)}i.high{background:linear-gradient(#ffbc76,#c15d83)}
    details{overflow-wrap:anywhere;white-space:pre-line}summary{cursor:pointer;font-size:14px}details p{padding-top:12px}`]
})
export class SpaceWeatherComponent {
  readonly time=inject(AstronomicalTimeService);
  readonly data=inject(Environment);
  readonly weather=inject(SpaceWeatherService);
  readonly feeds=[
    {key:'flares',title:'Éruptions · 7 jours',provider:'NOAA · GOES'},
    {key:'cme',title:'Éjections coronales',provider:'NASA · DONKI'},
    {key:'alerts',title:'Bulletins et alertes',provider:'NOAA · SWPC'}
  ] as const;
  constructor(){
    this.refresh();
    const timer=window.setInterval(()=>this.refresh(),15*minute);
    inject(DestroyRef).onDestroy(()=>clearInterval(timer));
  }
  refresh(){this.data.refresh();this.weather.refreshKp();for(const feed of this.feeds) this.weather.refresh(feed.key);}
}

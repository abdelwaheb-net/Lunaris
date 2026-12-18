import { StreamComponent } from './stream.component';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Temporal } from '@js-temporal/polyfill';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { Remote } from '../../core/remote';
import { NotificationService } from '../notifications/notifications.service';
import { CalendarEntry, EventDetectionService, EventVisibilityCalculator, kinds } from './event-detection.service';
import { FeedStatusComponent } from '../../shared/feed-status.component';

@Component({
  imports:[StreamComponent,RouterLink,FeedStatusComponent],providers:[EventDetectionService,EventVisibilityCalculator],
  template:`
    <main class="module stack">
      <div><p class="kicker">Calendrier · {{ time.place().city }} · {{ time.place().timezone }}</p><h1>Événements astronomiques</h1>
        <p>31 jours à partir de la date choisie. Changez la ville dans l’en-tête pour recalculer les circonstances locales.</p>
      </div>
      <app-cosmic-stream/>
      <h2>Calendrier local</h2><div class="panel grid">
        <label>À partir du<input type="date" #start min="1900-01-01" max="2100-12-31" [value]="date()" (change)="date.set(start.value)"/></label>
        <label>Type<select #kind (change)="type.set(kind.value)"><option value="">Tous</option>
          @for(k of kinds;track k){<option>{{ k }}</option>}</select></label>
        <label>Visibilité géométrique<select #v (change)="filter.set(v.value)"><option value="">Toutes</option>
          @for(k of visibility();track k){<option>{{ k }}</option>}</select></label>
      </div>
      <div class="row between">
        <a routerLink="/eclipses">Calendrier détaillé des éclipses →</a><a routerLink="/alertes">Mes rappels →</a>
      </div>
      <app-feed-status [status]="feed.status()" (retry)="reload()"/>
      <small>Conjonctions entre planètes et avec la Lune. Oppositions des planètes extérieures. Les occultations sont des candidates à confirmer. L’horizon ne tient pas compte du relief ni des nuages.</small>
      @if(!alerts.meteors.data()){
        <small>Essaims · neuf maxima mondiaux prévus en 2027. <a [href]="alerts.meteorSource" target="_blank" rel="noopener">Calendrier IMO ↗</a></small>
      }
      @if(alerts.meteors.status()==='error'){<p>Flux distant indisponible. Sélection locale conservée.</p>}
      @for(event of list();track $index){
        <details class="panel">
          <summary><strong>{{ event.title }}</strong> · {{ time.format(event.time,'stamp') }}
            <span class="tag">{{ event.kind }}</span> <small>{{ event.visibility }}</small></summary>
          <p>{{ event.detail }}</p><p>{{ event.source }} · {{ time.place().city }}</p>
          @if(event.time>time.now()){
            <button [attr.aria-pressed]="alerts.pinned(event.time,event.title)" (click)="alerts.togglePin(event.time,event.title)">
              {{ alerts.pinned(event.time,event.title)?'Retirer le rappel':'Me prévenir' }}</button>
          }
        </details>
      } @empty { @if(feed.status()==='ready'){<p>Aucun événement pour ces filtres.</p>} }
    </main>`,
  styles:['summary{cursor:pointer}details.panel{padding:14px 18px}details p{margin-top:12px}summary small{margin-left:6px}']
})
export class EventsComponent {
  readonly time=inject(AstronomicalTimeService);
  readonly alerts=inject(NotificationService);
  private readonly engine=inject(EventDetectionService);
  readonly feed=new Remote<CalendarEntry[]>();
  readonly date=signal(this.time.date());
  readonly type=signal('');
  readonly filter=signal('');
  readonly kinds=kinds;
  readonly all=computed(()=>{
    const base=this.feed.data();
    if(!base || !this.date())return [];
    const end=Temporal.PlainDate.from(this.date()).add({days:31}).toString();
    const meteor=this.alerts.showerList().filter(m=>{
      const d=this.time.local(m.time).toPlainDate().toString();
      return d>=this.date()&&d<end;
    }).map((m):CalendarEntry=>({kind:'Météores',time:m.time,title:m.title,detail:'Maximum mondial annoncé',
      source:m.detail??'',visibility:'Visibilité inconnue'}));
    return [...base,...meteor].sort((a,b)=>a.time-b.time);
  });
  readonly visibility=computed(()=>[...new Set(this.all().map(e=>e.visibility))]);
  readonly list=computed(()=>this.all().filter(e=>(!this.type()||e.kind===this.type())&&(!this.filter()||e.visibility===this.filter())));
  constructor(){effect(()=>this.reload());}
  reload(){
    const place=this.time.place(),date=this.date();
    this.filter.set('');
    void this.feed.load(signal=>this.engine.search(date,place,signal),45000);
  }
}

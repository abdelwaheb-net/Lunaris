import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { alertTypes } from '../../models/platform';
import { NotificationService } from './notifications.service';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <div><p class="kicker">Mon espace · {{ service.time.place().city }}</p><h1>Notifications</h1></div>
      <div class="split">
        <section class="panel">
          <h2>Agenda actif</h2>
          @for (event of service.agenda();track $index) {
            <div class="rule">
              <a [routerLink]="event.link">{{ event.title }} ↗</a>
              <p>{{ service.time.format(event.time,'stamp') }} {{ event.detail }}</p>
              @if(service.pinned(event.time,event.title)){<button (click)="service.togglePin(event.time,event.title)">Retirer le rappel</button>}
            </div>
          } @empty {<p>Aucun événement actif disponible.</p>}
        </section>
        <section class="panel stack">
          <h2>Mes alertes</h2>
          @for (key of service.types;track key) {
            <label class="row"><input type="checkbox" [checked]="service.prefs.value().alerts[key]" (change)="service.toggle(key)"/>{{ labels[key] }}</label>
          }
          <label>Prévenir avant l’événement
            <select #lead [value]="service.prefs.value().lead" (change)="service.prefs.patch({lead:+lead.value})">
              <option value="15">15 min</option><option value="60">1 heure</option><option value="360">6 heures</option><option value="1440">24 heures</option>
            </select>
          </label>
          <button [attr.aria-pressed]="service.browser()" (click)="service.enable()">{{ service.browser()?'Désactiver':'Activer' }} les notifications du navigateur</button>
          <small>Autorisation · {{ service.permission() }}. Alertes locales tant que la page reste active. Les bulletins NOAA récents sont signalés à réception.</small>
          @if (service.prefs.value().alerts.space && service.weather.alerts.status()==='error') {<p>Bulletins NOAA indisponibles.</p>}
          @if (service.prefs.value().alerts.space && service.weather.alerts.status()==='loading') {<small>Chargement des bulletins NOAA…</small>}
          @if (service.prefs.value().alerts.satellite && service.satellite()?.place!==service.time.place()) {
            <small>Aucun calcul de passage pour ce lieu. Ouvrez le suivi pour charger un satellite.</small>
          }
          @if (service.prefs.value().alerts.meteor) {
            <small>{{ service.meteors.status()==='error'?'Catalogue distant inaccessible.':'' }}
              @if(!service.meteors.data()){<a [href]="service.meteorSource" target="_blank" rel="noopener">Sélection IMO 2027</a>}
              Pics mondiaux, visibilité locale non garantie.</small>
          }
          <small>Les passages dépendent des calculs du dernier <a routerLink="/satellites">satellite consulté</a> pour ce lieu pendant la session.</small>
        </section>
      </div>
    </main>`
})
export class NotificationsComponent {
  readonly service=inject(NotificationService);
  readonly labels=alertTypes;
}

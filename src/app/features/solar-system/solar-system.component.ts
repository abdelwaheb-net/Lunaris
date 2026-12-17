import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlanetaryCalculationsService } from '../../core/planetary-calculations.service';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { PreferencesService } from '../../core/preferences.service';

@Component({
  imports: [RouterLink],
  template: `
    <main class="module stack">
      <div><p class="kicker">{{ time.place().city }} · {{ time.format(time.minute(),'stamp') }}</p>
        <h1>Système solaire</h1>
        <div class="row between"><p>Positions apparentes depuis la Terre</p><a routerLink="/planetarium">Voir les orbites en 3D ↗</a></div>
      </div>
      <div class="row">
        @for (planet of planets(); track planet.id) {
          <button (click)="index.set($index)" [attr.aria-pressed]="index()===$index">{{ planet.name }}</button>
        }
      </div>
      @let p = selected();
      <div class="split">
        <article class="panel row between">
          <div class="planet" [style.--tint]="p.color" [class.ring]="p.name==='Saturne'"></div>
          <div><h2 class="metric">{{ p.name }}</h2>
            <p>{{ p.constellation }} · {{ prefs.distance(p.distance) }}</p>
            <p>Ascension droite {{ p.ra.toFixed(3) }} h<br>Déclinaison {{ p.dec.toFixed(2) }}°</p>
            <p>Révolution · {{ p.period.toFixed(1) }} jours</p><small>Illustration hors échelle</small>
          </div>
        </article>
        <article class="panel">
          <h2>Cette nuit</h2>
          @for (w of windows(); track w.start) {
            <p>{{ time.format(w.start,'stamp') }} – {{ time.format(w.end) }}</p>
            <strong>Plus haut à {{ time.format(w.best) }} · {{ w.altitude.toFixed(1) }}°</strong>
          } @empty { <p>Aucun créneau restant avec les seuils choisis.</p> }
          <p>Altitude ≥ {{ prefs.value().minAltitude }}° · Soleil ≤ {{ prefs.value().darkness }}° · pas de 10 min</p>
          <a routerLink="/reglages">Modifier les seuils →</a>
        </article>
      </div>
      <div class="panel table"><table><thead><tr><th>Planète</th><th>Hauteur</th><th>Azimut</th><th>Magnitude</th><th>Constellation</th></tr></thead>
        <tbody>@for (item of planets(); track item.id) {
          <tr><td><button (click)="index.set($index)" [style.color]="item.color">{{ item.name }}</button></td>
            <td [class.ok]="item.altitude>0">{{ item.altitude.toFixed(1) }}°</td><td>{{ item.azimuth.toFixed(1) }}°</td>
            <td>{{ item.magnitude.toFixed(1) }}</td><td>{{ item.constellation }}</td></tr>
        }</tbody>
      </table></div>
      <small>Une altitude positive ne garantit pas la détection. La luminosité du ciel, la météo et l’instrument comptent également.</small>
    </main>`,
  styles: [`.planet{width:clamp(90px,13vw,185px);aspect-ratio:1;border-radius:50%;margin:20px;
    background:radial-gradient(circle at 28% 32%,#fff8,transparent 27%,#0001 44%,#000b 78%),var(--tint);
    box-shadow:0 0 58px color-mix(in srgb,var(--tint) 24%,transparent);position:relative}
    .ring:before{content:'';position:absolute;inset:35% -28%;border-radius:50%;border:8px solid #cfba92;transform:rotate(-20deg);border-top-color:transparent}`]
})
export class SolarSystemComponent {
  readonly time = inject(AstronomicalTimeService);
  readonly prefs = inject(PreferencesService);
  readonly planets = inject(PlanetaryCalculationsService).current;
  private readonly conditions = inject(ObservationConditionsService);
  readonly index = signal(3);
  readonly selected = computed(() => this.planets()[this.index()]);
  readonly windows = computed(() => this.conditions.remaining()[this.index()].windows);
}

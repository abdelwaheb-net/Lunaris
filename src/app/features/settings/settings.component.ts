import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LocationService, validPlace } from '../../core/location.service';
import { PreferencesService } from '../../core/preferences.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { SolarCalculationsService } from '../../core/luminaries.service';
import { prayerMethods } from '../../models/platform';
import { IntegrationsComponent } from './integrations.component';

@Component({
  imports: [FormsModule, RouterLink, IntegrationsComponent],
  template: `
    <main class="module stack">
      <div><p class="kicker">Mon espace · {{ time.format(time.now(),'date') }}</p>
        <h1>Réglages et intégrations</h1>
        <p role="status">{{ prefs.persisted() ? 'Réglages enregistrés sur cet appareil.' : 'Stockage indisponible. Réglages temporaires.' }}</p>
      </div>
      @let p = prefs.value();
      @let site = places.selected();
      <div class="split">
        <section class="panel stack">
          <h2>Site d’observation</h2>
          <p>Recherchez une ville dans l’en-tête ou précisez sa position ici. Si vous déplacez le site, ajustez aussi le fuseau.</p>
          <form ngNativeValidate class="stack" (ngSubmit)="apply(name.value,country.value,lat.valueAsNumber,lon.valueAsNumber,height.value,zone.value)">
            <div class="fields">
              <label>Lieu<input #name [value]="site.city" required maxlength="100"/></label>
              <label>Pays<input #country [value]="site.country" maxlength="100"/></label>
              <label>Latitude (° nord)<input #lat type="number" required step="any" min="-90" max="90" [value]="site.latitude"/></label>
              <label>Longitude (° est)<input #lon type="number" required step="any" min="-180" max="180" [value]="site.longitude"/></label>
              <label>Altitude en mètres<input #height type="number" min="-500" max="10000" step="any" [value]="site.elevation ?? ''" placeholder="Non renseignée"/></label>
              <label>Fuseau IANA<input #zone [value]="site.timezone" required placeholder="Europe/Paris"/></label>
            </div>
            <div class="row"><button class="primary">Appliquer le site</button>
              <button type="button" (click)="places.bookmark()">Mémoriser {{ site.city }}</button>
            </div>
            <small role="status">{{ feedback() }}</small>
          </form>
          @if (places.saved().length) {
            <div class="row rule">
              @for (place of places.saved();track $index) {
                <div class="row"><button (click)="places.selected.set(place);feedback.set('')">{{ place.city }}</button>
                <button [attr.aria-label]="'Retirer '+place.city" (click)="remove($index)">×</button></div>
              }
            </div>
          }
        </section>
        <section class="panel stack">
          <h2>Affichage et observation</h2>
          <label>Langue de navigation et formats régionaux
            <select [ngModel]="p.locale" (ngModelChange)="prefs.patch({locale:$event})">
              <option value="fr-FR">Français</option><option value="en-GB">English</option><option value="ar-TN">العربية</option>
            </select>
          </label>
          <small>Les explications et les cours restent en français.</small>
          <label>Distances
            <select [ngModel]="p.units" (ngModelChange)="prefs.patch({units:$event})">
              <option value="km">Kilomètres</option><option value="mi">Miles</option>
            </select>
          </label>
          <label>Hauteur minimale de la cible · {{ p.minAltitude }}°
            <input #alt type="range" [value]="p.minAltitude" min="0" max="80" (input)="prefs.patch({minAltitude:+alt.value})"/>
          </label>
          <label>Soleil sous l’horizon
            <select [ngModel]="p.darkness" (ngModelChange)="prefs.patch({darkness:$event})">
              <option [ngValue]="-6">Fin du crépuscule civil (−6°)</option>
              <option [ngValue]="-12">Nautique (−12°)</option><option [ngValue]="-18">Astronomique (−18°)</option>
            </select>
          </label>
          <div class="row between"><a routerLink="/photo">Mon matériel →</a><a routerLink="/alertes">Mes alertes →</a></div>
        </section>
      </div>
      <section class="panel stack">
        <div><h2>Horaires de prière</h2><p>Angles sous l’horizon · Fajr {{ angles().fajr }}° et Isha {{ angles().isha }}°</p></div>
        <div class="grid">
          <label>Méthode
            <select [ngModel]="p.method" (ngModelChange)="prefs.patch({method:$event})">
              @for (method of methods;track method.id) {<option [value]="method.id">{{ method.name }}</option>}
              <option value="custom">Angles personnalisés</option>
            </select>
          </label>
          <label>Asr · ombre en plus de celle à midi
            <select [ngModel]="p.shadow" (ngModelChange)="prefs.patch({shadow:$event})">
              <option [ngValue]="1">Une longueur</option><option [ngValue]="2">Deux longueurs (hanafite)</option>
            </select>
          </label>
          <label>Limite aux hautes latitudes
            <select [ngModel]="p.polar" (ngModelChange)="prefs.patch({polar:$event})">
              <option value="none">Sans ajustement</option><option value="half">Moitié de la nuit</option>
              <option value="seventh">Septième de la nuit</option><option value="angle">Fraction liée à l’angle</option>
            </select>
          </label>
        </div>
        @if (p.method === 'custom') {
          <div class="fields">
            @for (key of keys;track key) {
              <label>{{ key === 'fajr' ? 'Fajr' : 'Isha' }} · {{ p[key] }}°
                <input #angle type="range" min="1" max="30" step="0.1" [value]="p[key]" (input)="setAngle(key,+angle.value)"/>
              </label>
            }
          </div>
        }
        @let times = solar.prayers();
        <div class="row rule between mono">
          <span>Fajr {{ time.format(times.fajr.time) }}{{ times.fajr.adjusted?' *':'' }}</span>
          <span>Dhuhr {{ time.format(times.dhuhr) }}</span><span>Asr {{ time.format(times.asr) }}</span>
          <span>Maghrib {{ time.format(times.maghrib) }}</span>
          <span>Isha {{ time.format(times.isha.time) }}{{ times.isha.adjusted?' *':'' }}</span>
        </div>
        <small>* Horaire ajusté avec la durée de la nuit. Un tiret indique qu’aucun horaire n’a pu être établi. Aucun décalage de calendrier local n’est appliqué.</small>
      </section>
      <app-integrations/>
    </main>`,
  styles: [`.fields {display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
    label,input,select {min-width:0;width:100%} section {align-content:start}`]
})
export class SettingsComponent {
  readonly prefs = inject(PreferencesService);
  readonly places = inject(LocationService);
  readonly time = inject(AstronomicalTimeService);
  readonly solar = inject(SolarCalculationsService);
  readonly feedback = signal('');
  readonly methods = Object.entries(prayerMethods).map(([id, method]) => ({id, name:method.name}));
  readonly keys = ['fajr','isha'] as const;
  readonly angles = computed(() => {
    const p = this.prefs.value();
    return p.method === 'custom' ? p : prayerMethods[p.method];
  });

  setAngle(key: 'fajr' | 'isha', angle: number) { this.prefs.patch({[key]:angle}); }
  remove(index: number) { this.places.saved.update(old => old.filter((_, i) => i !== index)); }
  apply(city: string, country: string, latitude: number, longitude: number, height: string, timezone: string) {
    const place = {city:city.trim(), country:country.trim(), latitude, longitude, timezone:timezone.trim(),
      elevation:height ? Number(height) : undefined};
    if (!place.city || !validPlace(place)) {
      this.feedback.set('Vérifiez les coordonnées et le fuseau horaire IANA.');
      return;
    }
    this.places.selected.set(place);
    this.feedback.set('Site actif · ' + place.city + ' · ' + place.timezone);
  }
}

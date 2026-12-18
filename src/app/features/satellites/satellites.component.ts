import { Component, computed, inject, signal } from '@angular/core';
import { EarthMapComponent, MapPoint } from '../../shared/earth-map.component';
import { PreferencesService } from '../../core/preferences.service';
import { CatalogComponent } from './catalog.component';
import { OrbitGlobeComponent } from './orbit-globe.component';
import { SatellitesService } from './satellites.service';

@Component({
  imports:[EarthMapComponent,CatalogComponent,OrbitGlobeComponent],
  template:`
    <main class="module stack">
      <div><p class="kicker">Suivi orbital · {{ time.place().city }}</p><h1>Satellite Intelligence</h1></div>
      <app-orbit-catalog/>
      <div class="row">
        <button [attr.aria-pressed]="globe()" (click)="globe.set(!globe())">{{ globe()?'Carte 2D':'Globe 3D' }}</button>
        <label>Instant de la carte · {{ time.place().timezone }}<input #t type="datetime-local" [value]="time.input(at())" (change)="set(t.value)"></label>
        <button (click)="cursor.set(null);error.set('')">Maintenant</button>
        @if(sat.orbit.data();as o){<button (click)="cursor.set(o.epoch);error.set('')">À l’époque des éléments</button>}
      </div>
      @if(error()){<p role="alert">{{ error() }}</p>}
      @if(globe()){<app-orbit-globe [time]="at()"/>}
      @else {<app-earth-map [points]="points()" [path]="path()"/>}
      @if(position();as p){
        <p class="mono">Carte · {{ time.format(p.time,'stamp') }} · {{ p.coord[0].toFixed(3) }}°, {{ p.coord[1].toFixed(3) }}° · {{ prefs.distance(p.altitude,1) }} · estimation SGP4</p>
      } @else {<p>Aucune estimation pour cet instant. Vérifiez l’époque des éléments.</p>}
      <div class="split">
        <div class="panel">
          <h2>{{ sat.object().name }} · position calculée maintenant</h2>
          @if (sat.current();as p) {
            <p>{{ sat.orbit.data()?.source }} · époque des éléments {{ time.format(sat.orbit.data()?.epoch,'stamp') }}</p>
            <div class="metric">{{ prefs.distance(p.altitude,1) }} · {{ prefs.distance(p.speed,2) }}/s</div>
            <p>{{ p.coord[0].toFixed(3) }}°, {{ p.coord[1].toFixed(3) }}° · {{ time.format(p.time,'clock') }}</p>
            <small>SGP4 · trace sur une période ou 24 h au plus, sans télémétrie. Les prévisions s’arrêtent sept jours après l’époque des éléments.</small>
          } @else if (sat.orbit.status()==='loading') {<p>Récupération des éléments orbitaux…</p>}
          @else {<p class="error">Éléments non disponibles, invalides ou trop anciens. Vérifiez la source ou collez deux lignes TLE récentes.</p>}
          <details class="rule">
            <summary>Importer les éléments TLE · NORAD {{ sat.object().id }}</summary>
            <textarea #tle rows="4" aria-label="Deux lignes TLE" placeholder="1 … et 2 …"></textarea>
            <button (click)="sat.load(sat.object(),tle.value)">Calculer</button>
          </details>
          @if (sat.object().id===25544) {
            <button [disabled]="sat.external.status()==='loading'" (click)="sat.fetchIss()">Demander la position publiée de l’ISS</button>
            @if (sat.external.data();as fix) {
              <p>Where the ISS at? · {{ time.format(fix.time,'stamp') }} · {{ fix.coord[0].toFixed(3) }}°, {{ fix.coord[1].toFixed(3) }}° · {{ prefs.distance(fix.altitude) }}</p>
              <small>Point orange sur la carte 2D à l’instant courant. Cette source externe peut également fournir une estimation orbitale.</small>
            } @else if (sat.external.status()==='error') {<p>Source externe indisponible.</p>}
          }
        </div>
        <article class="panel"><h2>Passages potentiels · jusqu’à 48 h</h2>
          @if (sat.current()) {
            @for (p of sat.upcoming();track p.start) {
              <div class="rule">
                @if ($first) {<p class="tag">{{ p.start > time.now() ? 'Prochain passage · '+time.countdown(p.start) : 'En cours' }}</p><br>}
                <b>{{ time.format(p.start,'stamp') }} – {{ time.format(p.end) }}</b>
                <p>Hauteur max. {{ p.max.toFixed(0) }}° · départ à {{ p.bearing.toFixed(0) }}°</p>
                @if(p.start>time.now()){
                  <button [attr.aria-pressed]="sat.alerts.pinned(p.start,label())" (click)="sat.alerts.togglePin(p.start,label(),false,'/satellites')">Rappel local</button>
                }</div>
            } @empty { <p>Aucun créneau trouvé.</p> }
          } @else { <p>En attente d’éléments exploitables.</p> }
          <small>Pas de 30 s, hauteur ≥ 10°, Soleil ≤ −6°, satellite hors de l’ombre cylindrique de la Terre. La luminosité et les nuages ne sont pas modélisés.</small>
        </article>
      </div>
      <small><a href="https://celestrak.org/NORAD/elements/" target="_blank" rel="noopener">CelesTrak</a> ·
        <a href="https://wheretheiss.at/" target="_blank" rel="noopener">Where the ISS at?</a></small>
    </main>`,
  styles:['textarea{width:100%;margin:12px 0}summary{cursor:pointer}']
})
export class SatellitesComponent {
  readonly globe=signal(false);
  readonly cursor=signal<number|null>(null);
  readonly error=signal('');
  readonly sat=inject(SatellitesService);
  readonly time=this.sat.time;
  readonly prefs=inject(PreferencesService);
  readonly at=computed(()=>this.cursor()??this.time.minute());
  readonly position=computed(()=>this.sat.track.at(this.at()));
  readonly path=computed(()=>this.sat.track.trace(this.at()));
  label(){return 'Passage potentiel · '+this.sat.object().name;}
  set(v:string){try{this.cursor.set(this.time.parse(v));this.error.set('');}catch{this.error.set('Heure invalide ou ambiguë.');}}
  readonly points=computed<MapPoint[]>(()=>{
    const site=this.time.place();
    const points:MapPoint[]=[{coordinates:[site.latitude,site.longitude],name:site.city}];
    const current=this.position(),external=!this.cursor()&&this.sat.object().id===25544?this.sat.external.data():null;
    for(const o of this.sat.track.constellation(this.at()))if(o.id!==this.sat.object().id)points.push({name:o.name+' · estimation',coordinates:o.coord,color:'#8c36e0',radius:4});
    if(current)points.push({coordinates:current.coord,name:this.sat.object().name+' · SGP4',color:'#1963da'});
    if(external)points.push({coordinates:external.coord,name:'ISS · source externe',color:'#f46816'});
    return points;
  });

}

import { Component, computed, inject, signal } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { SkyService } from './sky.service';
import { Direction } from '../../core/ephemeris';

@Component({
  providers: [SkyService],
  template: `
  <main class="module stack">
    <div class="row between"><div><p class="kicker">{{ time.place().city }} · {{ time.place().timezone }}</p>
      <h1>Voûte céleste</h1></div>
      <div class="row">
        <input type="datetime-local" min="1900-01-01T00:00" max="2100-12-31T23:59" #when aria-label="Instant local"
          [value]="time.input(at())" (change)="set(when)" />
        <button [attr.aria-pressed]="manual()===null" (click)="manual.set(null);error.set('')">Maintenant</button>
      </div>
    </div>
    @if (error()) {<p class="error">{{ error() }}</p>}
    <div class="split">
      <div class="panel chart-panel">
        <svg class="chart" viewBox="-275 -275 550 550" aria-label="Carte du ciel vue vers le zénith">
          @for (r of [240,160,80];track r) {<circle [attr.r]="r" fill="none" stroke="#4564a0" stroke-dasharray="3 5"/>}
          <path d="M-240 0H240M0 -240V240" stroke="#263d67"/>
          @for (dir of ['N','E','S','O'];track dir) {
            @let q = xy({altitude: -7,azimuth:90*$index});
            <text [attr.x]="q.x" [attr.y]="q.y+5" text-anchor="middle" fill="#d7e7ff">{{ dir }}</text>
          }
          @if (lines()) {
            @for (figure of drawings(); track $index) {
              <path [attr.d]="figure.path" stroke="#6b90dc92" fill="none" stroke-width=".9"/>
              @if (figure.label; as c) { <text [attr.x]="c.x" [attr.y]="c.y" fill="#8caadb" font-size="10">{{ figure.name }}</text> }
            }
          }
          @for (p of visible(); track $index) {
            <g [attr.transform]="'translate('+p.x+' '+p.y+')'" (click)="selection.set(p.name)">
              <title>{{ p.name }}</title>
              <circle [attr.r]="p.radius" [attr.fill]="p.color"/>
              @if (p.name===selection()) { <circle r="11" fill="none" stroke="#ffce8a"/> }
              @if (p.label || p.name===selection()) {
                <text y="-10" font-size="11" text-anchor="middle" [attr.fill]="p.color" stroke="#08132c" stroke-width="3" paint-order="stroke">{{ p.name }}</text>
              }
            </g>
          }
        </svg>
      </div>
      <aside class="panel stack">
        <label>Rechercher un astre<input type="search" #query placeholder="Jupiter, Sirius, HIP…" (input)="filter.set(query.value)" /></label>
        <div class="matches">
          @for (point of matches();track $index) {
            <button class="row between" [attr.aria-pressed]="selection()===point.name" (click)="selection.set(point.name)">
              {{ point.name }}<small>{{ point.altitude.toFixed(1) }}°</small>
            </button>
          } @empty { <p>Aucun objet correspondant.</p> }
        </div>
        @if (selected(); as p) {
          <div><h2>{{ p.name }}</h2>
          <p>Azimut {{ p.azimuth.toFixed(1) }}° · hauteur {{ p.altitude.toFixed(1) }}°</p>
          <span class="tag">{{ p.altitude<0 ? 'Sous l’horizon' : 'Au-dessus de l’horizon' }}</span></div>
        }
        <label>Orientation · {{ sky.bearing() }}°<input #heading type="range" min="0" max="359" [value]="sky.bearing()"
          (input)="sky.stop();sky.bearing.set(heading.valueAsNumber)"/></label>
        <div class="row"><button (click)="lines.set(!lines())" [attr.aria-pressed]="lines()">Constellations</button>
          <button (click)="sky.orient()" [attr.aria-pressed]="sky.listening()">Boussole</button></div>
        <small role="status">{{ sky.status() }} {{ sky.xr() }}</small>
        @if (sky.catalog.status()==='loading') { <p>Chargement des étoiles…</p> }
        @if (sky.catalog.status()==='error') { <button (click)="sky.load()">Catalogue indisponible · Réessayer</button> }
      </aside>
    </div>
    <small>Est à gauche en regardant le zénith, nord en haut au cap 0°. Étoiles jusqu’à la magnitude 4,5, indépendamment de la luminosité du jour. <a href="catalog/LICENSE.txt" target="_blank">D3-Celestial · O. Frohn</a></small>
  </main>`,
  styles: [`.chart-panel{background:radial-gradient(circle,#172d54,#060d20 70%);align-content:center}
    .matches{max-height:195px;overflow:auto}.matches button{width:100%;margin-bottom:4px}
    g{cursor:pointer}.chart{max-height:75dvh}aside{align-content:start}`]
})
export class SkyComponent {
  readonly sky = inject(SkyService);
  readonly time = inject(AstronomicalTimeService);
  readonly manual = signal<number|null>(null);
  readonly at = computed(() => this.manual() ?? this.time.minute());
  readonly positions = computed(() => this.sky.project(this.at()));
  readonly selection = signal('Lune');
  readonly filter = signal('');
  readonly lines = signal(true);
  readonly error = signal('');
  readonly visible = computed(() => this.positions().points.filter(p=>p.altitude>=0).reverse().map(p=>({...p,...this.xy(p)})));
  readonly selected = computed(() => this.positions().points.find(p=>p.name===this.selection()));
  readonly matches = computed(() => this.positions().points.filter(p=>
    p.name.toLowerCase().includes(this.filter().toLowerCase().trim())).slice(0,24));
  readonly drawings = computed(() => this.positions().figures.map(figure => {
    let path = '';
    const points = [];
    for (const line of figure.lines) {
      let start = true;
      for (const position of line) {
        if (position.altitude < 0) { start = true; continue; }
        const point = this.xy(position);
        points.push(point);
        path += (start ? 'M' : 'L') + point.x + ' ' + point.y;
        start = false;
      }
    }
    return { path, name:figure.name, label:points.length>2 ? points[Math.floor(points.length/2)] : null };
  }));
  xy(p: Direction) {
    const angle = (this.sky.bearing()-p.azimuth)*Math.PI/180;
    const radius = 240*(1-p.altitude/90);
    return { x:radius*Math.sin(angle), y:-radius*Math.cos(angle) };
  }
  set(input: HTMLInputElement) {
    try {
      if (!input.validity.valid) throw new Error();
      this.manual.set(this.time.parse(input.value));
      this.error.set('');
    } catch { this.error.set('Heure locale invalide ou ambiguë. Choisissez une autre heure.'); }
  }
}

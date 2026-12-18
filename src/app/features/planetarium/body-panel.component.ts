import { Component, computed, input, signal } from '@angular/core';
import { PlanetOrbitalPeriod } from 'astronomy-engine';
import { World, worlds } from './planetarium.service';
import { radii } from '../../core/body-facts';
@Component({
  selector:'app-body-panel',
  template:`
    <section class="panel split">
      <div><p class="kicker">Dimensions · NASA / JPL</p>
        <h2>{{ body().name }} · {{ body().parent || 'Étoile' }}</h2>
        <div class="metric">{{ radius()*2 }} km</div><p>Diamètre moyen{{ body().parent?'':' nominal' }}</p>
        @if(period();as days){<p>Période sidérale · {{ days.toFixed(2) }} jours</p>}
        <a href="https://ssd.jpl.nasa.gov/planets/phys_par.html" target="_blank" rel="noopener">Planètes ↗</a> ·
        <a href="https://ssd.jpl.nasa.gov/sats/phys_par/" target="_blank" rel="noopener">Satellites ↗</a>
      </div>
      <div>
        <label>Comparer les diamètres avec
          <select #other [value]="compare()" (change)="compare.set(other.value)">
            @for(name of names;track name){<option [value]="name" [selected]="name===compare()">{{ name }}</option>}
          </select>
        </label>
        <svg viewBox="0 0 320 145" width="100%" height="140" aria-label="Comparaison à la même échelle">
          <circle cx="80" cy="72" [attr.r]="radius()*scale()" [attr.fill]="body().color"/>
          <circle cx="240" cy="72" [attr.r]="radii[compare()]*scale()" fill="#87aff6"/>
        </svg>
        <small>{{ body().name }} · {{ (radius()/radii[compare()]).toPrecision(4) }} × le diamètre de {{ compare() }}</small>
      </div>
    </section>`
})
export class BodyPanelComponent {
  readonly body=input.required<World>();
  readonly radii=radii;
  readonly compare=signal('Terre');
  readonly names=Object.keys(radii);
  readonly radius=computed(()=>radii[this.body().name]);
  readonly scale=computed(()=>67/Math.max(this.radius(),radii[this.compare()]));
  readonly period=computed(()=>{
    const planet=worlds.find(p=>p.name===this.body().name);
    return planet ? PlanetOrbitalPeriod(planet.id) : null;
  });
}

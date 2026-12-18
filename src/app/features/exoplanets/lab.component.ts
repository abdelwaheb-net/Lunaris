import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ResearchState } from '../../core/research-state';
import { ExoplanetsService } from './exoplanets.service';
import { HabitabilityAnalysisEngine } from './habitability';

@Component({
  selector:'app-habitability',imports:[RouterLink],
  template:`
    @let p=db.current(); @let result=analysis();
    <div class="split">
      <article class="panel stack">
        <div class="row between"><h2>{{ p.name }} · bilan radiatif</h2>
          <button [attr.aria-pressed]="state.favorites().includes(p.name)" (click)="state.toggle(p.name)">★ Favori</button></div>
        <label>Albédo de Bond supposé · {{ albedo().toFixed(2) }}
          <input type="range" min="0" max="0.95" step="0.01" [value]="albedo()" #slider (input)="albedo.set(+slider.value)"></label>
        <div class="row between"><b class="metric">{{ result.temperature?.toFixed(0) ?? '—' }} K</b><span class="tag">Estimation</span></div>
        <small>{{ result.trace.method }} · {{ result.trace.uncertainty }}</small>
        <p>Terre à albédo identique · {{ engine.equilibrium(1,albedo()).toFixed(0) }} K. Référence publiée pour {{ p.name }} · {{ p.equilibrium ?? '—' }} K, hypothèses potentiellement différentes.</p>
        <h3>{{ result.zone }}</h3>
        <p>Étoile · {{ p.teff ?? '—' }} K. Flux · {{ result.flux?.toPrecision(4) ?? '—' }} S⊕.
          @if(result.limits;as limits){Zone de {{ limits.outer.toFixed(3) }} à {{ limits.inner.toFixed(3) }} S⊕.}</p>
        <small><a [href]="result.model.url" target="_blank" rel="noopener">{{ result.model.name }} ↗</a>
          · planète de référence de 1 M⊕, étoile de séquence principale entre 2 600 et 7 200 K. Classification au flux central,
          sans prise en compte des incertitudes stellaires ni de la composition réelle.</small>
        @if(result.atmosphere;as a){<a [href]="a.url" target="_blank" rel="noopener">{{ a.label }} ↗</a>}
        @else {<p>Aucun indice atmosphérique référencé ici pour cet objet.</p>}
        <p>La température d’équilibre exclut l’effet de serre. La présence dans cette zone ne démontre ni eau liquide, ni habitabilité, ni vie.</p>
      </article>
      <article class="panel stack">
        <h2>Repères terrestres</h2>
        <div class="table"><table><thead><tr><th>Grandeur</th><th>Terre</th><th>{{ p.name }}</th><th>Écarts − / +</th></tr></thead>
          <tbody>@for(row of comparison();track row[0]){<tr>@for(cell of row;track $index){<td>{{ cell }}</td>}</tr>}</tbody>
        </table></div>
        <small>Écarts publiés dans PSCompPars. Un tiret indique une valeur indisponible. Les masses peuvent provenir d’une relation masse–rayon.</small>
        <h3>Historique des découvertes · {{ p.host }}</h3>
        @for(x of db.history();track x.name){<div class="rule row between">
          <button (click)="db.selected.set(x.name)">{{ x.name }}</button>
          <span>{{ x.year ?? '—' }} · {{ x.method }}</span><small>Publication {{ x.published||'—' }}</small></div>}
        <a routerLink="/connaissances" [queryParams]="{objet:p.name}">Explorer les relations →</a>
      </article>
    </div>`
})
export class LabComponent{
  readonly db=inject(ExoplanetsService);
  readonly state=inject(ResearchState);
  readonly engine=inject(HabitabilityAnalysisEngine);
  readonly albedo=signal(.3);
  readonly analysis=computed(()=>this.engine.estimate(this.db.current(),this.albedo()));
  readonly comparison=computed(()=>{
    const p=this.db.current(),values=this.db.details(p);
    const err=(pair:(number|null)[])=>pair.map(x=>x??'—').join(' / ');
    return [['Masse','1 M⊕',values[1],err(p.errors.mass)],['Rayon','1 R⊕',values[3],err(p.errors.radius)],
      ['Période','≈ 365,26 j',values[5],err(p.errors.period)],['Flux','1 S⊕',p.flux??'—',err(p.errors.flux)]];
  });
}

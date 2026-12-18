import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchiveComponent } from '../../shared/archive.component';
import { Engineering, fields } from './design';

@Component({
  imports:[RouterLink,ArchiveComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Space Engineering Lab · simulation conceptuelle</p><h1>Concevoir un satellite</h1>
        <p>Les valeurs initiales sont des hypothèses pédagogiques modifiables. Les résultats ne valident ni la sécurité ni la faisabilité d’un vol.</p></header>
      <div class="split">
        <section class="panel stack">
          <div class="grid"><label>Configuration<input #name maxlength="80" [value]="lab.name()" (input)="lab.name.set(name.value)"></label>
            <label>Charge utile<input #payload maxlength="100" [value]="lab.payload()" (input)="lab.payload.set(payload.value)"></label></div>
          @for(part of parts;track part.title){
            <details [open]="$first"><summary>{{ part.title }}</summary>
              <div class="grid">@for(f of part.inputs;track f[0]){
                <label>{{ f[1] }}<input type="number" required #v step="any" [attr.min]="f[2]" [attr.max]="f[3]" [value]="lab.values()[f[0]]" (input)="lab.set(f[0],v.valueAsNumber)">
                  @if(!(lab.values()[f[0]]>=f[2]&&lab.values()[f[0]]<=f[3])){<small class="error">{{ f[2] }} à {{ f[3] }}</small>}</label>
              }</div>
            </details>
          }
        </section>
        <section class="panel stack">
          @if(lab.result();as r){
            <span class="kicker">Orbite circulaire · {{ lab.values().height }} km</span>
            <div class="metric">{{ r.period.toFixed(2) }} min / orbite</div>
            <p>Masse {{ r.mass.toFixed(2) }} kg · réserve {{ (lab.values().limit-r.mass).toFixed(2) }} kg</p>
            <p>Charge moyenne {{ r.power.toFixed(1) }} W · solde {{ r.balance.toFixed(2) }} Wh par orbite</p>
            <p>Éclipse centrale {{ r.eclipse.toFixed(1) }} min · besoin {{ r.need.toFixed(2) }} Wh</p>
            <p>Perte en espace libre {{ r.loss.toFixed(2) }} dB · marge théorique {{ r.margin.toFixed(2) }} dB · horizon {{ r.horizon.toFixed(0) }} km</p>
            @for(flag of r.flags;track flag){<b class="warm">{{ flag }}</b>}
            <div class="row"><button class="primary" [disabled]="!lab.name().trim()" (click)="lab.keep()">Comparer</button>
              <button (click)="lab.download()">Exporter JSON</button><a routerLink="/operations">Inspecter en 3D →</a></div>
            <app-archive [capture]="lab.capture"/>
          } @else {<p class="warm">Corrigez les valeurs hors limites avant le calcul.</p>}
          <small role="status">{{ lab.notice() }}</small>
        </section>
      </div>
      @if(lab.records().length){
        <section class="panel table"><h2>Configurations · huit dernières</h2>
          <table><thead><tr><th>Recharger</th><th>Charge</th><th>kg</th><th>min</th><th>Wh / orbite</th><th>Marge dB</th></tr></thead>
            <tbody>@for(d of lab.records();track $index){
              <tr><td><button (click)="lab.restore(d)">{{ d.name }}</button></td><td>{{ d.payload }}</td><td>{{ d.metrics.mass.toFixed(2) }}</td>
                <td>{{ d.metrics.period.toFixed(2) }}</td><td>{{ d.metrics.balance.toFixed(2) }}</td><td>{{ d.metrics.margin.toFixed(1) }}</td></tr>
            }</tbody></table>
        </section>
      }
      <details class="panel"><summary>Hypothèses et références</summary>
        <p>Terre sphérique de rayon équatorial 6 378,137 km. Loi de Kepler à deux corps. L’éclipse maximale suppose le Soleil dans le plan orbital et une ombre cylindrique. La puissance solaire saisie est nette, la consommation moyennée sur toute l’orbite. L’inclinaison sert à la scène 3D.</p>
        <p>La perte géométrique dépend de la longueur d’onde et de la distance saisie. Les pertes supplémentaires sont déclaratives. Propagation atmosphérique, pointage, vieillissement et thermique restent à étudier.</p>
        <div class="row"><a href="https://ssd.jpl.nasa.gov/astro_par.html" target="_blank" rel="noopener">JPL ↗</a>
          <a href="https://www.itu.int/rec/R-REC-P.525/en" target="_blank" rel="noopener">UIT-R P.525 ↗</a></div>
      </details>
    </main>`,styles:[`summary{font-weight:600;padding:10px 0}input:invalid{border-color:#e7ad69}`]
})
export class EngineeringComponent{
  readonly lab=inject(Engineering);
  readonly parts=[{title:'Orbite et masse',inputs:fields.slice(0,5)},{title:'Énergie',inputs:fields.slice(5,10)},{title:'Liaison radio',inputs:fields.slice(10)}];
}

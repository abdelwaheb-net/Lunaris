import { ActivatedRoute } from '@angular/router';
import { LabComponent } from './lab.component';
import { Component, computed, inject } from '@angular/core';
import { ExoplanetsService } from './exoplanets.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';

@Component({
  imports:[LabComponent],
  template:`
    <main class="module stack">
      <div class="row between">
        <div><p class="kicker">NASA Exoplanet Archive · PSCompPars</p><h1>Exoplanet Lab</h1></div>
        <button [disabled]="db.feed.status()==='loading'" (click)="load()">Charger le catalogue NASA</button>
      </div>
      <div aria-live="polite">
        @if(requested&&!found()){ <p>{{ requested }} est absent de la sélection actuelle. Vous pouvez charger le catalogue NASA.</p> }
        @if(db.feed.status()==='loading'){<p>Chargement du catalogue…</p>}
        @if(db.feed.status()==='error'){<p class="error">Archive distante indisponible. La sélection locale reste consultable.</p>}
        <small>{{ db.all().length }} planètes · {{ db.feed.data()?.length?'Archive reçue le '+clock.format(db.feed.fetched(),'stamp'):'Extrait local du 18 décembre 2026' }}</small>
      </div>
      <div class="split">
        <article class="panel">
          <div class="grid">
            <label>Planète ou étoile<input [value]="db.query()" #q type="search" placeholder="TRAPPIST-1" (input)="db.query.set(q.value);db.page.set(0)"/></label>
            <label>Détection<select [value]="db.method()" #method (change)="db.method.set(method.value);db.page.set(0)">
              <option value="">Toutes</option>@for(m of db.methods();track m){<option [value]="m">{{ m }}</option>}
            </select></label>
            <label>Distance maximale (pc)<input type="number" min="0" [value]="db.maxDistance()??''" #d (input)="db.maxDistance.set(d.value ? +d.value : null);db.page.set(0)"/></label>
          </div>
          <p>{{ db.filtered().length }} résultats</p>
          <div class="results">
            @for(p of db.rows();track p.name){
              <div class="row between rule">
                <button [attr.aria-pressed]="db.current().name===p.name" (click)="db.selected.set(p.name)">{{ p.name }}</button>
                <button [attr.aria-pressed]="db.compare().includes(p.name)" (click)="db.toggle(p.name)">Comparer</button>
              </div>
            } @empty {<p>Aucun résultat dans le catalogue chargé.</p>}
          </div>
          <div class="row between">
            <button [disabled]="!db.page()" (click)="db.page.set(db.page()-1)">Précédent</button>
            <button [disabled]="(db.page()+1)*20>=db.filtered().length" (click)="db.page.set(db.page()+1)">Suivant</button>
          </div>
        </article>
        <article class="panel">
          @let p=db.current();
          <h2>{{ p.name }}</h2>
          @if(db.system().length) {
            <svg viewBox="-152 -152 304 304" role="img" aria-label="Répartition des demi-grands axes du système">
              <circle r="10" fill="#ffc66b"/>
              @for(o of db.system();track o.planet.name){
                <circle [attr.r]="o.r" fill="none" stroke="#425678"/>
              }
              @for(o of db.system();track o.planet.name) {
                <circle [attr.cx]="o.x" [attr.cy]="o.y" r="7" [attr.fill]="o.planet.name===p.name?'#ffd989':'#8ea8ff'"
                  (click)="db.selected.set(o.planet.name)"><title>{{ o.planet.name }} · {{ o.planet.axis }} ua</title></circle>
              }
            </svg>
            <div class="row">@for(o of db.system();track o.planet.name){
              <button (click)="db.selected.set(o.planet.name)">{{ o.planet.name }}</button>
            }</div>
            <small>Schéma interactif · espacement en racine carrée. Angles et tailles illustratifs. Corps sans demi-grand axe omis.</small>
          }
          @for(value of db.details(p);track $index){
            <div class="row between rule"><small>{{ labels[$index] }}</small><b>{{ value }}</b></div>
          }
        </article>
      </div>
      <app-habitability/>
      @if(db.compared().length) {
        <div class="panel table"><h2>Comparaison · quatre dernières sélections</h2>
          <table><thead><tr><th>Mesure</th>@for(p of db.compared();track p.name){
            <th><button (click)="db.toggle(p.name)">{{ p.name }} ×</button></th>
          }</tr></thead><tbody>
          @for(label of labels;track label;let i=$index){
            <tr><th>{{ label }}</th>@for(p of db.compared();track p.name){<td>{{ db.details(p)[i] }}</td>}</tr>
          }</tbody></table>
        </div>
      }
      <p>Les valeurs composites peuvent être estimées ou provenir de publications différentes. M sin i est une masse minimale.
        Un tiret indique une donnée absente. <a href="https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html" target="_blank" rel="noopener">Définitions NASA ↗</a></p>
    </main>`,
  styles:[`.results{max-height:540px;overflow:auto;margin-bottom:10px;padding-right:8px}
    svg{display:block;width:100%;max-height:270px;background:radial-gradient(ellipse,#242b4c,#0a1228);border-radius:16px;margin-bottom:12px}
    circle{cursor:pointer}`]
})
export class ExoplanetsComponent {
  readonly db=inject(ExoplanetsService);
  readonly clock=inject(AstronomicalTimeService);
  readonly requested=inject(ActivatedRoute).snapshot.queryParamMap.get('objet');
  readonly found=computed(()=>this.db.all().some(p=>p.name===this.requested));
  constructor(){this.openRequested();}
  async load(){await this.db.load();this.openRequested();}
  private openRequested(){
    if(this.requested&&this.found())this.db.selected.set(this.requested);
  }
  readonly labels=['Étoile','Masse','Nature de la masse','Rayon','Distance','Période','Demi-grand axe','Détection','Année de découverte'];
}

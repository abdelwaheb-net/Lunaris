import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { normalize } from '../../core/body-facts';
import { exportJson } from '../../core/research-state';
import { Lab } from './lab';
import { Model, models } from './registry';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Scientific Model Registry · {{ models.length }} méthodes locales</p><h1>Registre des modèles</h1>
        <p>Les paramètres initiaux sont des hypothèses pédagogiques. Les références documentent les méthodes. La validation des implémentations reste à effectuer.</p></header>
      <div class="panel row">
        <input type="search" #q placeholder="Domaine, formule, paramètre…" aria-label="Filtrer les modèles" (input)="query.set(q.value)">
        <select #level aria-label="Fidélité" (change)="filter.set(level.value)"><option value="">Tous les niveaux</option>
          @for(f of levels;track f){<option>{{ f }}</option>}</select>
        <button [attr.aria-pressed]="only()" (click)="only.set(!only())">★ Favoris</button>
        <button [disabled]="!chosen().length" [attr.aria-pressed]="compare()" (click)="compare.set(!compare())">Comparer · {{ chosen().length }}/3</button>
      </div>
      <div class="cards">
        @for(m of list();track m.id){
          <article class="panel stack">
            <small class="kicker">{{ m.domain }} · {{ m.fidelity }}</small>
            <h2>{{ m.name }}</h2><small>{{ m.id }} · {{ m.version }} · {{ m.author }}</small>
            <p>{{ m.description }}</p><p class="formula">{{ m.formula }}</p>
            <p>{{ m.validity }}</p><small>{{ m.limits }}</small>
            <details [open]="compare()"><summary>Entrées · {{ m.fields.length }}</summary>
              @for(f of m.fields;track f.key){<p>{{ f.label }} · {{ f.min }} à {{ f.max }} {{ f.unit }} · initial {{ f.initial }}</p>}
            </details>
            <small>{{ m.resources }} · {{ m.agent }}</small>
            <div class="row">@for(url of m.references;track url){<a [href]="url" rel="noopener noreferrer" target="_blank">Source {{ $index+1 }} ↗</a>}</div>
            <div class="row">
              <a class="btn primary" routerLink="/simulateur" [queryParams]="{model:m.id}">Utiliser</a>
              <button (click)="toggle(m)" [attr.aria-pressed]="chosen().includes(m)">Comparer</button>
              <button aria-label="Favori" (click)="db.favorite(m.id)" [attr.aria-pressed]="db.favorites().includes(m.id)">★</button>
              <button (click)="save(m)">Exporter la fiche</button>
            </div>
          </article>
        }@empty {<p>Aucun modèle pour cette sélection.</p>}
      </div>
    </main>`,
  styles:['.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:16px}.formula{color:#9eebff;overflow-wrap:anywhere}.panel{align-content:start}']
})
export class CatalogComponent{
  readonly db=inject(Lab);readonly models=models;
  readonly levels=[...new Set(models.map(m=>m.fidelity))];
  readonly query=signal('');readonly filter=signal('');readonly only=signal(false);readonly compare=signal(false);
  readonly chosen=signal<Model[]>([]);
  readonly list=computed(()=>this.compare()?this.chosen():models.filter(m=>(!this.only()||this.db.favorites().includes(m.id))&&
    (!this.filter()||m.fidelity===this.filter())&&normalize(JSON.stringify(m)).includes(normalize(this.query()))));
  toggle(m:Model){this.chosen.update(l=>l.includes(m)?l.filter(x=>x!==m):[m,...l].slice(0,3));if(!this.chosen().length)this.compare.set(false);}
  save(m:Model){exportJson('modele-'+m.id,m);}
}

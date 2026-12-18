import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Candidates, stages } from './candidates';
@Component({
  selector:'app-candidates',imports:[RouterLink],
  template:`
    <section class="panel stack">
      <div class="row between"><h2>Candidats à examiner · {{ db.pending().length }}</h2>
        <button [attr.aria-pressed]="db.watching()" (click)="db.watch()">{{ db.watching()?'Suspendre la veille':'Autoriser la veille NOAA et DONKI' }}</button></div>
      <small>Kp analysé automatiquement en veille · actualisation toutes les 15 minutes dans l’onglet visible. 100 candidats maximum par session. Flux Kp · {{ db.stream.weather.kp.status() }}</small>
      <div class="row"><select #f aria-label="Statut de validation" (change)="filter.set(f.value)"><option value="">Tous les statuts</option>
        @for(s of stages;track s){<option>{{ s }}</option>}</select>
        <a routerLink="/evenements">Catalogue d’événements →</a><a routerLink="/provenance">Dossiers de calcul →</a></div>
      <p role="status">{{ db.status() }}</p>
      @for(c of visible();track c.id){
        <details class="rule"><summary>{{ c.description }} · {{ stamp(c.point.time) }} · {{ c.history[0].stage===stages[4]?'Confirmation déclarée, non certifiée':c.history[0].stage }} (local)</summary>
          <div class="stack">
            <small>{{ c.id }} · {{ c.origin }} · Z {{ c.point.z.toFixed(2) }} · {{ c.method }} · {{ c.limits }}</small>
            <p>Hypothèse · {{ c.hypothesis }}</p>
            <ol>@for(step of c.plan;track step){<li>{{ step }}</li>}</ol>
            @for(link of c.links;track link){<p>{{ link }}</p>}
            <small>Coïncidences à ±90 min, sans inférence causale</small>
            @for(n of db.matches(c);track n.id){<a [href]="n.url" rel="noopener noreferrer" target="_blank">{{ n.title }} · {{ n.source }} ↗</a>}
            @empty {<small>Aucune correspondance dans les données horaires chargées.</small>}
            @for(h of c.history;track $index){<small>{{ stamp(h.at) }} · {{ h.stage }} · {{ h.reason }} {{ h.reference }}</small>}
            <label>Décision déclarative<select #stage>@for(s of stages.slice(1);track s){<option>{{ s }}</option>}</select></label>
            <label>Justification<input #reason maxlength="800"></label><label>Source externe de confirmation<input #url type="url" maxlength="500"></label>
            <small>Toute confirmation est une déclaration de l’utilisateur à vérifier auprès de la source. Aucune certification par Lunaris.</small>
            <div class="row"><button (click)="db.review(c,stage.value,reason.value,url.value)">Consigner ma décision</button>
              <button (click)="db.download(c)">Exporter avec la série</button></div>
          </div>
        </details>
      }
    </section>`
})
export class CandidatesComponent{
  readonly db=inject(Candidates);readonly stages=stages;readonly filter=signal('');
  readonly visible=computed(()=>this.db.list().filter(c=>!this.filter()||c.history[0].stage===this.filter()));
  stamp(t:number){return new Date(t).toISOString();}
}

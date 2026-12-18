import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { exportJson } from '../../core/research-state';
import { Orchestrator } from '../agents/orchestrator';
import { Advisor, recommend, prepare } from './advisor';
import { Lab } from './lab';
import { models, lookup } from './registry';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">AI Scientific Modeling · assistance locale</p><h1>Préparer une expérience</h1>
        <p>Le routage par mots-clés propose des modèles. Seules les valeurs écrites sous la forme clé=nombre sont reprises automatiquement. Les unités sont celles du registre.</p></header>
      <article class="panel stack">
        <label>Objectif scientifique<textarea #question rows="3" maxlength="450" placeholder="Simuler une rencontre de galaxies mass=2 ratio=0.5" (input)="text.set(question.value);override.set('')"></textarea></label>
        <div class="row">
          @for(hit of hits();track hit.id){<button [attr.aria-pressed]="m()===hit" (click)="override.set(hit.id)">{{ hit.name }}</button>}
          @empty {<small>Aucune correspondance automatique. Choisissez un modèle.</small>}
        </div>
        <label>Modèle retenu<select #chosen (change)="override.set(chosen.value)">
          <option value="" [selected]="!m()">Choisir…</option>
          @for(item of models;track item.id){<option [selected]="item===m()" [value]="item.id">{{ item.name }}</option>}</select></label>
      </article>
      @if(m();as model){
        @if(plan();as p){
          <div class="split">
            <section class="panel stack">
              <p class="kicker">{{ model.agent }} · {{ model.fidelity }}</p>
              <h2>{{ model.name }}</h2><p>{{ model.description }}</p><b>{{ model.formula }}</b>
              @for(f of model.fields;track f.key){<div class="row between rule">
                <span>{{ f.label }}</span><code>{{ f.key }}={{ p.spec.params[f.key] }} {{ f.unit }}</code></div>}
              <small>{{ p.spec.source }}</small>
              @for(w of p.warnings;track $index){<p class="warm">{{ w }}</p>}
              @if(!p.warnings.length){<a class="btn primary" routerLink="/simulateur" [queryParams]="{model:model.id}" (click)="db.propose(p.spec)">Vérifier les paramètres dans le simulateur →</a>}
              <small>Le calcul nécessite une action distincte dans l’atelier.</small>
            </section>
            <section class="panel stack">
              <p class="kicker">Model Validation · Scientific Data</p>
              <p>{{ model.validity }}</p><p>{{ model.limits }}</p>
              @if(recent();as r){
                <h2>Dernière exécution · {{ r.spec.name }}</h2><small>{{ r.trace }}</small>
                <p>Les valeurs ci-dessous proviennent du calcul enregistré. Le brouillon peut employer d’autres paramètres.</p>
                @for(note of analysis();track $index){<small>{{ note }}</small>}
                <a routerLink="/confrontation" (click)="db.selected.set(r.id)">Comparer aux mesures →</a>
              }@else{<p>Aucune exécution locale pour ce modèle.</p>}
              <div class="row">@for(url of model.references;track url){<a [href]="url" target="_blank" rel="noopener noreferrer">Référence {{ $index+1 }} ↗</a>}</div>
              <button (click)="report()">Exporter la note et ses limites</button>
              <a routerLink="/agents" (click)="review()">Soumettre aux agents locaux →</a>
            </section>
          </div>
        }
      }
    </main>`
})
export class ModelingComponent{
  readonly db=inject(Lab);private readonly advisor=inject(Advisor);private readonly network=inject(Orchestrator);
  readonly models=models;readonly text=signal('');readonly override=signal('');
  readonly hits=computed(()=>recommend(this.text()));
  readonly m=computed(()=>lookup(this.override())??this.hits()[0]);
  readonly plan=computed(()=>{const m=this.m();return m?prepare(m,this.text()):null;});
  readonly recent=computed(()=>this.db.completed().find(j=>j.spec.model===this.m()?.id));
  readonly analysis=computed(()=>{const run=this.recent();return run?this.advisor.analyze(run):[];});
  review(){
    const m=this.m();this.network.submit(m.name+' · '+this.text(),[m.agent,'Model Validation'],2);
  }
  report(){
    const model=this.m(),r=this.recent();
    const doc={domain:'Assistance',title:model.name,revision:'advisor-1',method:'Routage lexical, paramètres explicites, diagnostics descriptifs',
      sources:model.references,parameters:this.plan(),inputs:{model,question:this.text(),latest:r?.spec,trace:r?.trace},
      steps:['Choix du modèle','Contrôle du domaine','Résumé des résultats disponibles'],result:this.analysis(),limits:model.limits};
    const id=this.db.audit.capture(doc);exportJson('note-'+id,{...doc,id});
  }
}

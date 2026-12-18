import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Orchestrator } from './orchestrator';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Universal AI Network · {{ db.agents.length }} outils locaux</p><h1>Réseau d’agents</h1>
        <p>Confiez une question aux spécialistes de votre choix. Ils utilisent les catalogues et mesures disponibles dans Lunaris.</p></header>
      <section class="panel stack">
        <label>Question scientifique<textarea #question maxlength="500" rows="2" (input)="objective.set(question.value.trim())" placeholder="Quand observer Jupiter ce soir ?"></textarea></label>
        <div class="row"><button (click)="chosen.set(db.suggest(question.value))">Suggérer les agents</button>
          <label>Priorité<select #priority><option value="2">Normale</option><option value="3">Haute</option><option value="1">Basse</option></select></label>
          <button class="primary" [disabled]="!objective()||!chosen().length||db.queue().length>=12" (click)="db.submit(question.value,chosen(),+priority.value)">Lancer la revue · {{ chosen().length }}</button>
          <a routerLink="/assistant">Assistant conversationnel →</a><a routerLink="/modelisation">Modélisation assistée →</a>
        </div>
        <div class="grid">@for(a of db.metrics();track a.name){
          <button class="agent" [attr.aria-pressed]="chosen().includes(a.name)" (click)="toggle(a.name)">
            <b>{{ a.name }}</b><span>{{ a.skill }}</span><small>{{ a.calls?a.usable+' réponses / '+a.calls+' · '+a.mean+' ms':'Aucun appel récent' }}</small>
          </button>
        }</div>
        <small role="status">{{ db.active()||'En attente' }} · {{ db.queue().length }} en file · analyse déterministe, aucune commande externe.</small>
      </section>
      <div class="row between"><h2>Revues de cet onglet</h2><a routerLink="/provenance">Dossiers et journal →</a></div>
      @for(h of db.history();track h.id){
        <section class="panel stack">
          <small>{{ stamp(h.at) }} · priorité {{ h.priority }}</small><h2>{{ h.question }}</h2>
          @for(w of h.conflicts;track w){<p class="warm">{{ w }}</p>}
          @for(s of h.summary;track s){<p>{{ s }}</p>} @empty {<p>Aucune réponse exploitable pour cette sélection.</p>}
          @for(m of h.messages;track m.agent){
            <details class="rule"><summary>{{ m.agent }} · {{ m.quality }} · {{ m.elapsed }} ms</summary>
              @if(m.answer;as a){<h3>{{ a.title }}</h3>@for(l of a.lines;track $index){<p>{{ l }}</p>}
                <div class="row">@for(r of a.sources;track $index){<a [href]="r.url" rel="noopener noreferrer" target="_blank">{{ r.name }} ↗</a>}</div>}
            </details>
          }
          @if(h.review;as r){<p>{{ r.decision }} · {{ r.reason }}</p>} @else {
            <label>Motif requis pour la décision locale<input maxlength="500" #reason></label>
            <div class="row"><button [disabled]="!!h.conflicts.length||!h.summary.length" (click)="db.review(h,true,reason.value)">Retenir</button>
              <button (click)="db.review(h,false,reason.value)">À reprendre</button></div>}
          <button (click)="db.download(h)">Exporter la revue privée</button>
        </section>
      } @empty {<small>Les vingt dernières revues apparaîtront ici.</small>}
    </main>`,
  styles:['.agent{display:grid;text-align:start;gap:5px;padding:15px;min-width:0}.agent b{color:#a9e9ff}.agent span{white-space:normal}']
})
export class OrchestratorComponent{
  readonly db=inject(Orchestrator);
  readonly objective=signal('');
  readonly chosen=signal(['Planetary','Observation']);
  toggle(name:string){this.chosen.update(list=>list.includes(name)?list.filter(n=>n!==name):[...list,name]);}
  stamp(at:number){return new Date(at).toISOString();}
}

import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { config } from '../../core/config';
import { DocumentInfo } from '../../core/workspace';
import { Orchestrator } from '../agents/orchestrator';
import { category } from './records';

@Component({
  imports:[RouterLink],styleUrl:'./universal.css',
  template:`
    <main class="module stack">
      <header class="hero">
        <p class="kicker">Governance & Trust · {{ store.space.active()?.name||'Aucun projet' }}</p>
        <h1>Gouvernance et incidents</h1>
        <p>Le projet personnel est accessible au profil de ce navigateur. Évitez les secrets et les données personnelles dans le journal.</p>
        <div class="row"><a routerLink="/projets">Changer de projet</a><a routerLink="/provenance">Traces scientifiques</a>
          <a routerLink="/federation">Rôles et autorisations</a></div>
      </header>
      <div class="columns">
        <aside class="stack">
          <article class="panel stack">
            <h2>Politique de partage</h2>
            <b>{{ federation?'Fédération activée · authentification requise':'Fédération non configurée' }}</b>
            <p>Les rôles dépendent de l’espace. Un résumé partagé devient visible à ses membres. Vérifiez le périmètre, les licences et le contenu avant envoi.</p>
            <a routerLink="/depots">Décisions et statuts des dépôts →</a>
          </article>
          <article class="panel stack">
            <h2>Supervision des agents</h2><p>{{ agents.restrictions }}</p>
            <p>{{ pool.active() }} / {{ pool.limit }} workers occupés · {{ pool.pending() }} en attente</p>
            <a routerLink="/agents">Revoir les désaccords →</a>
            @for(item of agents.history();track item.id){
              <div class="rule"><small>{{ date(item.at) }} · {{ item.conflicts.length }} désaccords</small>
                <p>{{ item.review?.decision||'Décision en attente' }}</p>{{ item.review?.reason }}</div>
            }
          </article>
          <form class="panel stack" (submit)="$event.preventDefault();report(title.value,level.value,detail.value)">
            <h2>Déclarer un incident local</h2>
            <label>Titre<input #title required maxlength="150"></label>
            <label>Gravité<select #level><option>Mineure</option><option>Majeure</option><option>Critique</option></select></label>
            <label>Contexte et impact<textarea #detail required maxlength="1800" rows="4"></textarea></label>
            <small>Suivi privé. Aucune alerte envoyée à un opérateur.</small>
            <button class="primary" [disabled]="store.busy()||!store.space.active()">Consigner</button>
          </form>
        </aside>
        <div class="stack">
          <section class="panel stack">
            <h2>Incidents ouverts · {{ store.incidents().length }}</h2><p role="status">{{ store.notice() }}</p>
            @for(d of store.incidents();track d.id){
              <div class="stack rule">
                <small>{{ date(d.created) }}</small><h3>{{ d.title }}</h3><p>{{ d.summary }}</p>
                <label>Mesure prise et responsable déclaré<textarea #note required maxlength="1200"></textarea></label>
                <button [disabled]="store.busy()" (click)="resolve(d,note.value)">Consigner la résolution</button>
              </div>
            }@empty{<small>Aucun incident ouvert dans ce projet.</small>}
            <details><summary>Historique du projet</summary>
              @for(d of history();track d.id){<p>{{ date(d.created) }} · {{ d.title }} v{{ d.version }} · {{ d.summary }}</p>}
            </details>
          </section>
          <section class="panel stack">
            <h2>Journal local de la session</h2>
            <small>Tous projets de ce navigateur. Le journal institutionnel reste sur le serveur de la fédération.</small>
            <div class="scroll stack">
              @for(a of store.audit.actions();track $index){
                <div class="rule"><small>{{ date(a.at) }} · {{ a.domain }}</small><p>{{ a.action }}</p></div>
              }@empty{<small>Aucune action enregistrée.</small>}
            </div>
          </section>
        </div>
      </div>
    </main>`
})
export class GovernanceComponent{
  readonly agents=inject(Orchestrator);readonly store=this.agents.council.records;
  readonly pool=this.agents.council.lab.pool;readonly federation=config.federation;
  readonly history=computed(()=>this.store.rows().filter(d=>category(d)==='incident'));
  date(at:number){return new Date(at).toLocaleString('fr-FR');}
  report(title:string,severity:string,description:string){
    if(!description.trim()){this.store.notice.set('Décrivez l’impact.');return;}
    void this.store.write({kind:'incident',status:'Ouvert',title,summary:severity+' · '+description,limits:'Déclaration locale sans enquête indépendante.',
      citations:[],data:{severity,description,open:true}});
  }
  resolve(doc:DocumentInfo,reason:string){
    if(!reason.trim()){this.store.notice.set('Documentez la mesure prise.');return;}
    if(!this.store.incidents().includes(doc)||!window.confirm('Clore « '+doc.title+' » avec cette justification ?'))return;
    void this.store.write({kind:'incident',status:'Résolu',title:doc.title,parent:doc.id,summary:'Résolu · '+reason,limits:doc.limits,
      citations:[],data:{open:false,reason,initial:doc.id}});
  }
}

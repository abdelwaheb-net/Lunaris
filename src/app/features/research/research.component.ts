import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchiveComponent } from '../../shared/archive.component';
import { ResearchEngine } from './research.service';

@Component({
  imports:[RouterLink,ArchiveComponent],
  template:`
  <main class="module stack">
    <header><p class="kicker">Lunaris · Autonomous Research AI</p><h1>Centre de recherche</h1>
      <p>Un plan construit à partir de votre question, des catalogues chargés et des outils locaux.</p></header>
    <div class="split">
      <form class="panel stack" (submit)="$event.preventDefault();ai.run()">
        <label>Question scientifique<textarea #q maxlength="600" rows="3" required [value]="ai.question()" [disabled]="!!ai.progress()" (input)="ai.changeQuestion(q.value)"></textarea></label>
        <div class="row">@for(topic of topics;track topic){<button type="button" [disabled]="!!ai.progress()" (click)="ai.changeQuestion(topic)">{{ topic }}</button>}</div>
        @if(ai.study()){
          <label>Étoile de référence · un nom reconnu dans la question est prioritaire
            <input #host list="hosts" required [value]="ai.host()" [readOnly]="!!ai.recognized()" [disabled]="!!ai.progress()" (input)="ai.selected.set(host.value)">
          </label><datalist id="hosts">@for(h of ai.hosts();track h){<option [value]="h"></option>}</datalist>
          @if(ai.needsHost()){<small class="warm">Étoile non reconnue. Choisissez un nom dans la liste ou élargissez le catalogue.</small>}
          <div class="row"><a routerLink="/exoplanetes">Élargir le catalogue →</a>
            <label class="row"><input type="checkbox" #remote [checked]="ai.network()" (change)="ai.network.set(remote.checked)">Interroger NASA TAP pour cet hôte</label></div>
          <small>Seul le nom de l’hôte est envoyé avec la requête scientifique. Extrait PS embarqué pour TRAPPIST-1.</small>
        }
        <div class="row"><button class="primary" [disabled]="!!ai.progress()||!ai.question().trim()||ai.needsHost()">Lancer la recherche</button>
          @if(ai.progress()){<button type="button" (click)="ai.cancel()">Annuler</button>}</div>
        <small role="status">{{ ai.progress()||ai.message() }}</small>
      </form>
      <aside class="panel"><p class="kicker">Plan proposé</p>
        @for(step of ai.plan();track $index){<p class="rule"><b class="mono">{{ $index+1 }} · </b>{{ step }}</p>}
        <a routerLink="/assistant">Question rapide →</a></aside>
    </div>
    @if(ai.current();as r){
      <article class="panel stack">
        <span class="kicker">Rapport · {{ date(r.created) }} · {{ r.context }}</span>
        <h2>{{ r.question }}</h2><b>{{ r.conclusion }}</b>
        <details><summary>Méthode et objectifs</summary>@for(o of r.objectives;track $index){<p>{{ o }}</p>}</details>
        @for(flag of r.flags;track $index){<p class="warm">{{ flag }}</p>}
        @for(part of r.sections;track $index){
          <details class="rule"><summary>{{ part.title }} · {{ part.agents?.join(' / ')||'Outil local' }}</summary>
            @for(line of part.lines;track $index){<p>{{ line }}</p>}
            <div class="row">@for(c of part.sources;track $index){<a class="tag" [href]="c.url" target="_blank" rel="noopener noreferrer">{{ c.name }} ↗</a>}</div>
          </details>
        }
        <h3>Limites et incertitudes</h3>@for(limit of r.limits;track $index){<small>{{ limit }}</small>}
        <div class="row"><button (click)="ai.download()">Exporter le rapport et les données JSON</button>
          <a routerLink="/projets">Espace de travail →</a></div><app-archive [capture]="ai.capture"/>
      </article>
    }
    <section class="panel"><div class="row between"><h2>Historique local · 12 dernières recherches</h2>
      <button (click)="clear()" [disabled]="!ai.reports().length||!!ai.progress()">Effacer l’historique</button></div>
      <small>Questions et contexte du site sont conservés sur cet appareil.</small>
      @for(r of ai.reports();track r.created){<div class="row rule">
        <button (click)="ai.current.set(r)">{{ date(r.created) }} · {{ r.question }}</button>
        <button [disabled]="!!ai.progress()" (click)="ai.selected.set(r.host);ai.question.set(r.question)">Reprendre</button></div>}
    </section>
  </main>`
})
export class ResearchComponent {
  readonly ai=inject(ResearchEngine);
  readonly topics=['Habitabilité de TRAPPIST-1','Relations de M 31','Soleil, Lune et Kp','Premières étoiles','Astrophotographie ce soir'];
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  clear(){if(window.confirm('Effacer les recherches locales hors projets ?'))this.ai.clear();}
}

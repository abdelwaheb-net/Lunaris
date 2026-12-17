import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AssistantService } from './assistant.service';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <div><p class="kicker">Assistant astronomique</p><h1>Lunaris AI</h1>
        <p>Réponses locales par thèmes et éphémérides · {{ ai.available ? 'Passerelle configurée' : 'Aucun modèle distant connecté' }}</p>
      </div>
      <form class="panel stack" (submit)="$event.preventDefault();ai.ask(input.value,remote());input.value=''">
        <label>Votre question<input #input maxlength="600" required placeholder="Quelles planètes puis-je observer ce soir ?"/></label>
        @if (ai.available) {
          <label class="row"><input #allow type="checkbox" [checked]="remote()" (change)="remote.set(allow.checked)"/>
            Autoriser l’envoi des questions sans réponse locale avec la ville, le fuseau et les éphémérides</label>
        }
        <div class="row">
          <button class="primary" [disabled]="ai.busy()">{{ ai.busy()?'En attente…':'Demander ↗' }}</button>
          <button type="button" [disabled]="ai.busy()" (click)="ai.history.set([])">Effacer la conversation</button>
        </div>
      </form>
      <div class="row">@for (q of examples;track q) {<button [disabled]="ai.busy()" (click)="ai.ask(q,false)">{{ q }}</button>}</div>
      <div class="stack" aria-live="polite">
        @for (turn of ai.history();track turn) {
          <article class="panel">
            <p class="kicker">{{ turn.context }}</p><p>{{ turn.question }}</p><h2>{{ turn.answer.title }}</h2>
            @for (line of turn.answer.lines;track $index) {<p>{{ line }}</p>}
            @if (turn.answer.route;as url) {<a [routerLink]="url">Consulter les données →</a>}
          </article>
        }
      </div>
      <small>Historique limité à cet onglet. <a href="https://science.nasa.gov/moon/eclipses/" target="_blank" rel="noopener">Pourquoi la Lune rougit · NASA</a></small>
    </main>`
})
export class AssistantComponent {
  readonly ai=inject(AssistantService);
  readonly remote=signal(false);
  readonly examples=['Quelles planètes ce soir ?','Prochaine éclipse visible ?','Pourquoi la Lune apparaît-elle rouge ?',
    'Quand photographier Jupiter ?','Phase lunaire actuelle ?'];
}

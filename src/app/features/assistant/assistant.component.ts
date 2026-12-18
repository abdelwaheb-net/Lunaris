import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AssistantService } from './assistant.service';
import { VoiceService } from '../voice/voice.service';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <div><p class="kicker">Assistant astronomique</p><h1>Universal Intelligence</h1>
        <p>12 agents locaux · Sélection par mots-clés et calculs scientifiques · {{ ai.available ? 'Passerelle configurée' : 'Aucun modèle distant connecté' }}</p>
        <a class="btn" routerLink="/recherche">Planifier une recherche et confronter les sources →</a>
      </div>
      <form class="panel stack" (submit)="$event.preventDefault();ai.ask(input.value,remote());input.value=''">
        <label>Votre question<input #input maxlength="600" required placeholder="Quelles planètes puis-je observer ce soir ?"/></label>
        @if (ai.available) {
          <label class="row"><input #allow type="checkbox" [checked]="remote()" (change)="remote.set(allow.checked)"/>
            Autoriser l’envoi des questions sans réponse locale avec la ville, le fuseau et les éphémérides</label>
        }
        <div class="row">
          <button class="primary" [disabled]="ai.busy()">{{ ai.busy()?'En attente…':'Demander ↗' }}</button>
          <button type="button" [disabled]="ai.busy()" (click)="ai.conversation.clear()">Effacer la conversation</button>
        </div>
      </form>
      <div class="row">@for (q of examples;track q) {<button [disabled]="ai.busy()" (click)="ai.ask(q,false)">{{ q }}</button>}</div>
      <div class="stack" aria-live="polite">
        @for (turn of ai.history();track turn) {
          <article class="panel">
            <p class="kicker">{{ turn.context }}</p><p>{{ turn.question }}</p><h2>{{ turn.answer.title }}</h2>
            <div class="row">@for(agent of turn.answer.agents;track agent){<span class="tag">{{ agent }}</span>}</div>
            @for (line of turn.answer.lines;track $index) {<p>{{ line }}</p>}
            <div class="row">
              @for (source of turn.answer.sources;track source.url) { <a class="tag" [href]="source.url" target="_blank" rel="noopener">{{ source.name }} ↗</a> }
              <button (click)="exportText(ai.formatter.plain(turn))">Exporter en texte</button>
              @if(voice.synthesis){
                <button (click)="voice.speak(turn.answer.title+'. '+turn.answer.lines.join('. '))">Écouter</button>
                <button (click)="voice.cancel()">Arrêter</button>
              }
            </div>
            @if (turn.answer.route;as url) {<a [routerLink]="url" [queryParams]="{objet:turn.answer.object}">Consulter les données →</a>}
          </article>
        }
      </div>
      <small>Historique limité à cet onglet. <a href="https://science.nasa.gov/moon/eclipses/" target="_blank" rel="noopener">Pourquoi la Lune rougit · NASA</a></small>
    </main>`
})
export class AssistantComponent {
  readonly ai=inject(AssistantService);
  readonly voice=inject(VoiceService);
  readonly remote=signal(false);
  exportText(value:string) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([value],{type:'text/plain;charset=utf-8'}));
    a.download='Lunaris-observation.txt';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  readonly examples=['Soleil, phase lunaire et Kp','Relations de M 31','TRAPPIST-1 e','Mission Juno','Mon analyse','Mon rapport d’observation','Explique Jupiter','Quelles planètes ce soir ?','Prochaine éclipse visible ?','Pourquoi la Lune apparaît-elle rouge ?',
    'Quand photographier Jupiter ?','Phase lunaire actuelle ?'];
}

import { Component, inject } from '@angular/core';
import { VoiceService } from './voice.service';
@Component({
  selector:'app-voice',
  template:`
    <button class="mic" popovertarget="voice-command" aria-label="Commandes vocales" title="Lunaris Voice">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
        <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>
      </svg>
    </button>
    <div id="voice-command" popover #panel class="module" (toggle)="closed(panel)">
      <div class="stack">
        <div class="row between"><h2>Lunaris Voice</h2><button (click)="panel.hidePopover()" aria-label="Fermer">×</button></div>
        <small>Commandes en français. Le navigateur peut envoyer l’audio à son service de reconnaissance. Le micro démarre uniquement sur demande.</small>
        @if(voice.supported){
          <button class="primary" (click)="voice.listening()?voice.cancel():voice.start()">{{ voice.listening()?'Arrêter le micro':'Parler' }}</button>
        } @else {<p>Reconnaissance indisponible. Utilisez le clavier.</p>}
        <form class="stack" (submit)="$event.preventDefault();voice.text.set(command.value);voice.submit(command.value)">
          <input #command type="text" aria-label="Commande" maxlength="600" required placeholder="Affiche Jupiter" [value]="voice.text()" />
          <button>Exécuter</button>
        </form>
        @if(voice.synthesis){
          <label class="row"><input #read type="checkbox" [checked]="voice.autoRead()" (change)="voice.autoRead.set(read.checked)"/>Lire les réponses</label>
          <button (click)="voice.cancel()">Arrêter la lecture</button>
        } @else {<p>Synthèse vocale indisponible.</p>}
        <span role="status">{{ voice.message() }}</span>
        <small>Essayez « Montre la Lune », « Explique cette planète », « Lance le planétarium », « Zoom avant » ou « Pause ».</small>
      </div>
    </div>`,
  styles:[`.mic{display:grid;place-items:center;padding:10px;background:#272049;border:1px solid #5d5191;color:#dbcaff;border-radius:12px;cursor:pointer}
    [popover]{inset:66px 12px auto auto;margin:0;background:#0f1931;border:1px solid #4a5587;border-radius:18px;
      width:min(370px,100vw - 24px);max-height:80dvh;padding:19px;box-shadow:0 20px 54px #030714bb}`]
})
export class VoiceComponent {
  readonly voice=inject(VoiceService);
  closed(panel:HTMLElement){if(!panel.matches(':popover-open')&&this.voice.listening())this.voice.cancel();}
  ngOnDestroy(){this.voice.cancel();}
}

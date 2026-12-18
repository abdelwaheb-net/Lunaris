import { Component, inject } from '@angular/core';
import { JournalService } from './journal.service';
import { ProgramsComponent } from './programs.component';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';

@Component({
  providers:[JournalService],
  imports:[ProgramsComponent],
  template:`
    <main class="module stack">
      <div><p class="kicker">Personal Observatory · espace privé</p><h1>Mon observatoire</h1>
        <p>Vos notes et vos photos restent sur cet appareil. Groupes, publications publiques et modération nécessitent un serveur. Aucun compte connecté.</p>
      </div>
      <app-programs/>
      <h2>Carnet d’observation</h2>
      <div class="split">
        <form #form class="panel stack" (submit)="$event.preventDefault();add(form,subject.value,note.value,at.value,photo)">
          <h2>Nouvelle observation · {{ time.place().city }}</h2>
          <label>Objet observé<input #subject required maxlength="120" placeholder="Jupiter"/></label>
          <label>Instant local · {{ time.place().timezone }}<input #at required type="datetime-local" [value]="initial"/></label>
          <label>Notes<textarea #note rows="4" maxlength="4000" required></textarea></label>
          <label>Photo facultative · copie JPEG réduite, sans métadonnées<input #photo type="file" accept="image/png,image/jpeg,image/webp"/></label>
          <button class="primary" [disabled]="journal.busy()">{{ journal.busy()?'Chargement…':'Consigner dans le carnet' }}</button>
        </form>
        <aside class="panel stack">
          <h2>Profil local</h2>
          <label>Pseudonyme<input #name [value]="journal.nickname()" maxlength="60"/></label>
          <label>Intérêts et matériel<input #gear [value]="journal.interests()" maxlength="200"/></label>
          <button (click)="journal.profile(name.value,gear.value)">Enregistrer le profil</button>
          <h2>Défis personnels</h2>
          @for(c of journal.challenges;track c.name){
            <div class="row between"><span>{{ c.name }}</span><span class="tag">{{ count(c.match) }} entrées</span></div>
          }
        </aside>
      </div>
      @if(journal.localOnly()){<p class="error">Carnet temporaire. Exportez les notes à conserver avant de quitter la page.</p>}
      <div role="status">{{ journal.message() }}</div>
      <div class="row">@for(m of ['Historique','Favoris','Brouillons'];track m){
        <button [attr.aria-pressed]="journal.mode()===m" (click)="journal.mode.set(m)">{{ m }}</button>
      }</div>
      <div class="grid">
        @for(item of journal.visible();track item.id){
          <article class="panel">
            <p class="kicker">{{ item.city }} · {{ item.localTime.replace('T',' ') }} · {{ item.timezone }}</p>
            <h2>{{ item.subject }}</h2>
            @if(journal.urls.get(item.id);as url){<img loading="lazy" [src]="url" [alt]="item.subject"/>}
            <p class="note">{{ item.note }}</p>
            <div class="row">
              <button [attr.aria-pressed]="item.favorite" (click)="journal.favorite(item)">★ Favori</button>
              <button [attr.aria-pressed]="item.draft" (click)="journal.draft(item)">Brouillon de publication</button>
              <button (click)="journal.export(item)">Exporter la note</button>
              <button (click)="journal.remove(item)">Supprimer</button>
            </div>
            @if(item.draft){<p>Le partage inclut seulement le sujet et les notes. Vérifiez leur contenu avant envoi.</p>
              <button (click)="journal.share(item)">Partager le texte ou télécharger</button>}
          </article>
        } @empty {<p>Aucune entrée dans cette rubrique.</p>}
      </div>
    </main>`,
  styles:[`img{width:100%;border-radius:12px;max-height:380px;object-fit:contain}.note{white-space:pre-wrap}
    article{overflow-wrap:anywhere}aside{align-content:start}`]
})
export class CommunityComponent {
  readonly time=inject(AstronomicalTimeService);
  readonly journal=inject(JournalService);
  readonly initial=this.time.input(this.time.now());
  count(match:RegExp|null){return this.journal.history().filter(e=>match?match.test(e.subject):!!e.photo).length;}
  async add(form:HTMLFormElement,subject:string,note:string,localTime:string,photo:HTMLInputElement){
    const {timezone,city}=this.time.place();
    try{this.time.parse(localTime);}catch{this.journal.message.set('Instant local invalide ou ambigu.');return;}
    if(await this.journal.add({subject:subject.trim(),note:note.trim(),city,timezone,localTime,draft:false},photo.files?.[0])){
      form.reset();this.journal.mode.set('Historique');
    }
  }
}

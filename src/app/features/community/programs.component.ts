import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ResearchState } from '../../core/research-state';
import { Programs } from './programs';

@Component({
  selector:'app-programs',imports:[RouterLink],providers:[Programs],
  template:`
    <div class="split">
      <article class="panel stack">
        <div class="row between"><h2>Programme · {{ db.pending() }} à réaliser</h2><a routerLink="/conditions">Planificateur →</a></div>
        <form class="stack" (submit)="$event.preventDefault();db.add(target.value,note.value,gear.value,at.value)">
          <label>Cible<input #target required maxlength="100" list="program-targets" (change)="db.select(target.value)" [value]="db.planner.name()??''"></label>
          <datalist id="program-targets">
            @for(t of db.targets;track t.id){<option [value]="t.name"></option>}
            @for(f of state.favorites();track f){<option [value]="f"></option>}
          </datalist>
          <label>Objectif<input #note required maxlength="200" placeholder="Décrire les bandes nuageuses"></label>
          <label>Matériel<select #gear><option>Sans instrument</option>
            @for(g of db.instruments();track g){<option>{{ g }}</option>}</select></label>
          <label>{{ time.place().city }} · {{ time.place().timezone }}<input #at type="datetime-local" required></label>
          @if(db.planner.best();as best){
            <button type="button" (click)="target.value=db.planner.name()??'';at.value=time.input(best.time)">
              Utiliser le créneau calculé pour {{ db.planner.name() }} · {{ time.format(best.time,'stamp') }}</button>
          }
          <button class="primary">Ajouter au programme</button>
        </form>
        <small role="status">{{ db.message() }}</small>
        @for(g of db.goals();track g){
          <div class="rule"><b>{{ g.target }} · {{ g.objective }}</b>
            <p>{{ date(g.at,g.zone) }} · {{ g.zone }} · {{ g.city }} · {{ g.gear }}</p>
            <button [attr.aria-pressed]="g.done" (click)="db.toggle(g)">{{ g.done?'Réalisé ✓':'Marquer réalisé' }}</button></div>
        }
        <button (click)="db.export()">Exporter programme et matériel</button>
      </article>
      <article class="panel stack">
        <h2>Mes objets favoris</h2>
        @for(f of state.favorites();track f){<div class="row between">
          <a routerLink="/connaissances" [queryParams]="{objet:f}">{{ f }} →</a>
          <button (click)="state.toggle(f)">Retirer</button></div>
        } @empty {<a routerLink="/connaissances">Choisir un objet dans le graphe →</a>}
        @if(state.temporary()){<small>Favoris temporaires.</small>}
        <h2>Instruments</h2>
        <form class="stack" (submit)="$event.preventDefault();db.addGear(item.value);item.value=''">
          <label>Modèle et configuration<input #item maxlength="120" required placeholder="Lunette · ouverture, focale, oculaire"></label>
          <button>Enregistrer l’instrument</button>
        </form>
        <div class="row">@for(g of db.instruments();track g){<span class="tag">{{ g }}</span>}</div>
        <small>Inventaire local · aucun télescope connecté. Synchronisation distante inactive.</small>
        <a routerLink="/reglages">Préférences d’observation →</a>
      </article>
    </div>`,
  styles:[`.panel{align-content:start}`]
})
export class ProgramsComponent {
  readonly db=inject(Programs);
  readonly time=this.db.planner.time;
  readonly state=inject(ResearchState);
  date(at:number,zone:string){
    try{return new Intl.DateTimeFormat('fr-FR',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(at);}
    catch{return new Date(at).toISOString();}
  }
}

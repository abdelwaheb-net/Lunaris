import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { targets } from '../../core/observation-planner.service';
import { Coordination, Availability } from './coordination';

@Component({
  imports:[RouterLink],
  template:`
  <main class="module stack">
    <header><p class="kicker">Observation Coordination · planification locale</p><h1>Coordonner une campagne</h1>
      <p>Choisissez les instruments adaptés et déclarez leurs disponibilités en UTC. Aucun ordre ne sera envoyé aux sites.</p></header>
    <section class="panel stack" (input)="db.reset()">
      <div class="row between"><h2>Disponibilités par instrument</h2><a routerLink="/reseau">Gérer les sites →</a></div>
      @for(d of db.net.instruments();track d.id){
        <div class="row rule">
          <label>{{ d.site.city }} · {{ d.kind }} · {{ d.name }} · {{ d.status }}
            <input type="checkbox" #use [disabled]="d.status!=='Disponible'" (change)="update(d.id,use.checked,start.value,end.value)"></label>
          <label>Début UTC<input type="datetime-local" #start [value]="begin" (input)="update(d.id,use.checked,start.value,end.value)"></label>
          <label>Fin UTC<input type="datetime-local" #end [value]="finish" (input)="update(d.id,use.checked,start.value,end.value)"></label>
          <small>{{ d.profile }} · {{ d.site.timezone }}</small>
        </div>
      }@empty{<p>Ajoutez un instrument par site dans le réseau d’observatoires.</p>}
      <h2>Priorités scientifiques</h2>
      <div class="row">@for(t of targets;track t.id;let i=$index){
        <label>{{ t.name }}<select #p (change)="priorities[i]=+p.value;db.reset()">
          @for(n of [0,1,2,3];track n){<option [value]="n" [selected]="priorities[i]===n">{{ n||'Exclure' }}</option>}
        </select></label>
      }</div>
      <div class="grid"><label>Durée (min)<select #minutes (change)="db.reset()"><option>15</option><option selected>30</option><option>60</option><option>90</option></select></label>
        <label>Hauteur minimale (°)<input #alt type="number" min="0" max="85" value="20"></label>
        <label>Nuages maximum (%)<input #cloud type="number" min="0" max="100" value="60"></label></div>
      <label class="row"><input type="checkbox" #allow (change)="send.set(allow.checked);db.reset()">Envoyer les coordonnées cochées à Open-Meteo lors du calcul</label>
      <label class="row"><input type="checkbox" #strict [disabled]="!send()" (change)="db.reset()">Exclure les prévisions absentes</label>
      <small>Pas de 15 min, Soleil ≤ −12°, contrôle au début, au milieu et à la fin. Un instrument par site, priorité au nombre de sites, puis à la qualité pondérée. 48 h maximum par instrument.</small>
      <button class="primary" [disabled]="db.busy()" (click)="db.propose(slots(),priorities.slice(),+minutes.value,alt.valueAsNumber,cloud.valueAsNumber,send(),send()&&strict.checked)">{{ db.busy()?'Calcul en cours…':'Proposer les meilleures fenêtres' }}</button>
    </section>
    <div class="row between"><p role="status">{{ db.message() }}</p><a routerLink="/pilotage">Journal des opérations →</a></div>
    @for(w of db.results();track $index){
      <article class="panel stack">
        <h2>{{ w.target }} · {{ w.sites.length }} site(s) · {{ utc(w.at) }} UTC</h2>
        @for(s of w.sites;track s.device.id){
          <p>{{ s.device.site.city }} · {{ local(w.at,s.device.site.timezone) }} · {{ s.device.name }} · ≥ {{ s.alt.toFixed(1) }}° · {{ s.cloud===null?'Nuages inconnus':s.cloud+' % de nuages' }}</p>
        }
        <button (click)="db.confirm(w)">Valider dans mon planning · {{ w.minutes }} min</button>
      </article>
    }
  </main>`
})
export class CoordinationComponent{
  readonly db=inject(Coordination);readonly targets=targets;readonly send=signal(false);
  readonly priorities:number[]=targets.map(t=>t.name==='Jupiter'?2:0);
  readonly slots=signal<Availability[]>([]);
  readonly begin=this.utc(Date.now());readonly finish=this.utc(Date.now()+86400000);
  constructor(){this.db.reset();}
  ngOnDestroy(){this.db.reset();}
  utc(t:number){return new Date(t).toISOString().slice(0,16);}
  local(t:number,zone:string){return new Date(t).toLocaleString('fr-FR',{timeZone:zone})+' '+zone;}
  update(id:string,checked:boolean,start:string,end:string){
    const rest=this.slots().filter(s=>s.id!==id);
    this.slots.set(checked?[...rest,{id,from:Date.parse(start+'Z'),to:Date.parse(end+'Z')}]:rest);this.db.reset();
  }
}

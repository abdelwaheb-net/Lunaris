import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Journal } from './journal';

@Component({
  selector:'app-research-overview-nine',imports:[RouterLink],styleUrl:'./research.css',
  template:`
    <section class="hero">
      <p class="kicker">Laboratoire de recherche · {{ j.space.active()?.name||'Espace personnel' }}</p>
      @if(j.study();as s){
        <h2>{{ s.question }}</h2>
        <p>{{ s.theories.length }} hypothèses · {{ s.agents.length }} agents · {{ s.articles.length }} notices · {{ s.slots.length }} créneaux</p>
        <small>{{ s.pending?'Calcul demandé, état à consulter':s.result?s.result.findings.anomalies.length+' signalements · '+(s.decisions.length?'avis enregistrés':'revue attendue'):'Protocole à examiner' }}</small>
      }@else{
        <h2>{{ j.latest().length?j.latest().length+' investigations dans ce projet':'Quelle question voulez-vous explorer ?' }}</h2>
        <p>Choisissez une cible, comparez deux hypothèses et confrontez vos simulations aux mesures.</p>
      }
      <div class="row">
        <a class="btn primary" routerLink="/investigation" [queryParams]="{nouvelle:1}">+ Nouvelle investigation</a>
        <a routerLink="/investigation">Laboratoire →</a>
      </div>
      @if(j.latest().length){
        <div class="row">@for(d of j.latest().slice(0,3);track d.id){
          <a class="chip" routerLink="/investigation" [queryParams]="{version:d.id}">{{ d.title.slice(0,45) }}{{ d.title.length>45?'…':'' }} · v{{ d.version }}</a>
        }</div>
      }
    </section>`
})
export class ResearchOverviewNineComponent{readonly j=inject(Journal);}

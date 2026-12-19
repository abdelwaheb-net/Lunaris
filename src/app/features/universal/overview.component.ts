import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { save, stored } from '../../core/remote';
import { registry, SyncLedger } from '../../core/registry';
import { config } from '../../core/config';
import { Orchestrator } from '../agents/orchestrator';
import { Candidates } from '../discovery/candidates';
import { NetworkStore, InstrumentTelemetry } from '../network/network';
import { category } from './records';

const views=['Globale','Science','Missions','Infrastructure','Agents','Simulations','Collaboration'];
type Tile=[string,number|string,string];
@Component({
  selector:'app-universal-overview',imports:[RouterLink],styleUrl:'./universal.css',
  template:`
    <section class="hero stack">
      <div class="row between"><p class="kicker">Supervision · {{ store.space.active()?.name||'Session locale' }}</p>
        <a routerLink="/ecosysteme">Explorer le jumeau scientifique →</a></div>
      <div class="row" role="group" aria-label="Vue du centre de contrôle">
        @for(name of menu;track name){<button [attr.aria-pressed]="view()===name" (click)="select(name)">{{ name }}</button>}
      </div>
      <div class="readings">
        @for(t of tiles();track t[0]){<a [routerLink]="t[2]"><small>{{ t[0] }}</small><strong>{{ t[1] }}</strong></a>}
      </div>
      @if(view()==='Missions'){
        @for(d of store.missions().slice(0,4);track d.id){<a routerLink="/itineraires">{{ d.title }} · v{{ d.version }} · {{ d.summary }}</a>}
        @for(c of net.campaigns().slice(0,3);track $index){<span>{{ c.mode }} · {{ c.title }} · {{ date(c.at) }}</span>}
      }@else if(view()==='Infrastructure'||view()==='Science'){
        @if(telemetry.reading.data();as reading){<small>Dernier relevé · {{ reading.device }} · {{ date(reading.observed) }}</small>}
        @for(item of ledger.history().slice(0,4);track $index){
          <small>{{ date(item.time) }} · {{ source(item.channel) }} · {{ ledger.labels[item.state] }}</small>
        }@empty{<small>Aucune synchronisation consignée pendant cette session.</small>}
      }@else if(view()==='Collaboration'){
        <small>Les activités institutionnelles sont accessibles dans l’espace autorisé. Aucun contenu distant chargé ici.</small>
        @for(d of store.space.documents().slice(0,3);track d.id){<small>{{ date(d.created) }} · {{ d.kind }} · {{ d.title }}</small>}
      }@else if(view()==='Agents'){
        <small>{{ agents.restrictions }}</small>
        @for(t of agents.queue().slice(0,4);track t.id){<small>Priorité {{ t.priority }} · {{ t.agents.join(' / ') }}</small>}
      }@else if(view()==='Simulations'){
        @for(r of lab.completed().slice(0,3);track r.id){<small>{{ r.spec.name }} · {{ date(r.at) }}</small>}
      }@else{
        <small>Session locale · {{ pool.active() }} calculs en cours · Télémétrie · {{ telemetry.status() }}</small>
      }
      @if(store.space.issue()){<p role="alert">{{ store.space.issue() }}</p>}
      <div class="row"><a routerLink="/investigation">Laboratoire</a><a routerLink="/depots">Dépôts</a>
        <a routerLink="/gouvernance">Gouvernance</a><a routerLink="/academie">Académie</a></div>
    </section>`
})
export class OverviewComponent{
  readonly agents=inject(Orchestrator);readonly store=this.agents.council.records;
  readonly lab=this.agents.council.lab;readonly pool=this.lab.pool;
  readonly net=inject(NetworkStore);readonly telemetry=inject(InstrumentTelemetry);
  readonly ledger=inject(SyncLedger);private readonly candidates=inject(Candidates);
  readonly menu=views;private readonly previous=stored('view10');
  readonly view=signal(views.find(v=>v===this.previous)??views[0]);
  readonly tiles=computed<Tile[]>(()=>{
    const workers:Tile=['Workers occupés',this.pool.active()+' / '+this.pool.limit,'/calculs'];
    const research:Tile=['Études du projet',this.agents.council.journal.latest().length,'/investigation'];
    const reviews:Tile=['Synthèses à relire',this.agents.history().filter(r=>!r.review).length,'/agents'];
    const agent:Tile=['Agent actif',this.agents.active()||'Au repos','/agents'];
    const candidates:Tile=['Candidats à examiner',this.candidates.pending().length,'/decouverte'];
    const mission:Tile=['Missions simulées',this.store.missions().length,'/itineraires'];
    const issues:Tile=['Incidents ouverts',this.store.incidents().length,'/gouvernance'];
    const count=(kind:string)=>this.store.latest().filter(d=>category(d)===kind).length;
    const releases:Tile=['Dépôts privés',count('release'),'/depots'];
    switch(this.view()){
      case 'Science':return [research,candidates,releases,['Sources chargées',Object.values(this.ledger.latest()).filter(e=>e?.state==='ready').length,'/reglages']];
      case 'Missions':return [mission,['Campagnes déclarées',this.net.campaigns().length,'/pilotage'],['Bilans de ressources',count('resource'),'/ressources']];
      case 'Infrastructure':return [workers,['Instruments déclarés',this.net.instruments().length,'/reseau'],['Télémétrie',this.telemetry.status(),'/reseau'],issues];
      case 'Agents':return [agent,['En file',this.agents.queue().length,'/agents'],reviews,['Désaccords signalés',this.agents.history().reduce((n,r)=>n+r.conflicts.length,0),'/agents']];
      case 'Simulations':return [workers,['En attente',this.pool.pending(),'/calculs'],['Calculs terminés',this.lab.completed().length,'/simulateur'],
        ['Mondes fictifs',count('world'),'/civilisations'],['Bilans',count('resource'),'/ressources'],mission];
      case 'Collaboration':return [['Projets locaux',this.store.space.projects().length,'/projets'],releases,
        ['Fédération',config.federation?'Accès à vérifier':'Non configurée','/federation'],issues];
      default:return [research,agent,mission,candidates,reviews,issues];
    }
  });
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  source(id:string){return registry.find(r=>r[0]===id)?.[1]??id;}
  select(name:string){this.view.set(name);save('view10',name);}
}

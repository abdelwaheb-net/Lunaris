import { Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { registry } from '../../core/registry';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { gatewayRequired } from '../../core/registry';
import { exportJson } from '../../core/research-state';
import { DataHub } from './data-hub';
@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Universal Data Exchange</p><h1>Sources et données</h1>
        <p>Chaque export JSON conserve la provenance, le type, les champs scientifiques et les dates disponibles. Le chargement local peut provenir du cache.</p></header>
      <label>Filtrer les sources<input #filter type="search" [value]="hub.filter()" (input)="hub.filter.set(filter.value)" placeholder="Mesure, CelesTrak, NASA…"></label>
      <section class="grid">
        @for(r of hub.available();track r[0]){
          <article class="panel stack">
            <div><span class="kicker">{{ r[1] }}</span><h2>{{ r[2] }}</h2>
              <div class="row"><span class="tag">{{ r[3] }}</span><small>{{ hub.status(r[0]) }}</small></div></div>
            @if(log.latest()[r[0]];as last){<small>Dernière opération · {{ stamp(last.time) }}</small>}
            <div class="row">
              @if(hub.actions[r[0]];as sync){
                @if(!blocked(r[0])){<button [disabled]="log.latest()[r[0]]?.state==='loading'" (click)="sync()">Actualiser</button>}
              }
              @if(log.latest()[r[0]]?.state==='ready'||local.includes(r[0])){
                <button (click)="hub.download(r[0])">Exporter</button>
              }
              <a [routerLink]="r[4]">Module →</a>
              @if(r[5]){<a [href]="r[5]" target="_blank" rel="noopener noreferrer">Documentation ↗</a>}
            </div>
          </article>
        }
      </section>
      <section class="panel">
        <div class="row between"><h2>Synchronisations de la session</h2><button (click)="history()">Exporter le journal</button></div>
        <p>100 dernières lectures terminées, cache et imports inclus. Les coordonnées et les contenus privés sont exclus du journal. Les exports du site, des campagnes et du projet peuvent contenir des données privées.</p>
        @for(row of log.history();track $index){
          <div class="rule row between"><small>{{ stamp(row.time) }}</small><b>{{ row.channel }}</b><span>{{ log.labels[row.state] }}</span><small>{{ row.elapsed }} ms</small></div>
        } @empty {<small>Aucune lecture terminée dans cet onglet.</small>}
      </section>
    </main>`
})
export class ExchangeComponent{
  readonly hub=inject(DataHub);
  readonly log=this.hub.ledger;
  readonly local=['neo','sky','projects','missions'];
  readonly blocked=gatewayRequired;
  constructor(){
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(p=>{
      const source=registry.find(r=>r[0]===p.get('source'));
      this.hub.filter.set(source?.[2]??'');
    });
  }
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
  history(){exportJson('lunaris-synchronisations',this.log.history());}
}

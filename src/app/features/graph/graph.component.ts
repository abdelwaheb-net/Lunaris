import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ResearchState } from '../../core/research-state';
import { CosmicEntityService } from './cosmic-graph';
import { RelationshipsComponent } from './relationships.component';

@Component({
  imports:[RelationshipsComponent,RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">{{ db.graph.label }}</p><h1>Graphe scientifique</h1>
        <p>{{ db.index().size }} entités · {{ db.graph.snapshot().edges.length }} liens · sources par relation</p>
        <small>Extraits du 18 décembre 2026 et catalogue stellaire embarqué, complétés par les données chargées et vos déclarations locales. Sources composites, sans époques d’observation individuelles.</small></header>
      <div class="row">@for(past of visited();track past){<button (click)="visit(past)">{{ past }}</button>}</div>
      <div class="split">
        <article class="panel stack">
          <label>Objet, identifiant ou description<input type="search" #q (input)="query.set(q.value)" placeholder="Jupiter, M 31, Juno…"></label>
          <label>Famille<select #kind (change)="type.set(kind.value)"><option value="">Toutes</option>
            @for(t of db.types();track t){<option>{{ t }}</option>}</select></label>
          <div class="list stack">
            @for(entity of results();track entity.name){
              <button class="row between" [attr.aria-pressed]="entity.name===name()" (click)="visit(entity.name)">
                {{ entity.name }} <small>{{ entity.type }}</small></button>
            } @empty {<p>Aucun résultat dans le catalogue chargé.</p>}
          </div>
          <small>60 premiers résultats · <a routerLink="/exoplanetes">Étendre le catalogue avec la NASA →</a></small>
        </article>
        @if(selected();as item){
          <article class="panel">
            <div class="row between"><span class="kicker">{{ item.type }}</span>
              <button [attr.aria-pressed]="state.favorites().includes(item.name)" (click)="state.toggle(item.name)">★ Favori</button></div>
            <h2>{{ item.name }}</h2><p>{{ item.detail }}</p>
            <p><a routerLink="/investigation" [queryParams]="{objet:item.name}">Étudier cet objet →</a></p>
            <div class="row"><a [href]="item.source.url" target="_blank" rel="noopener noreferrer">{{ item.source.name }} ↗</a>
              @if(item.route){<a [routerLink]="item.route" [queryParams]="item.source.url.startsWith('/')?null:item.route==='/planetarium'?{astre:item.name}:{objet:item.name}">Explorer →</a>}</div>
            @if(state.temporary()){<small>Favoris temporaires sur cet appareil.</small>}
            <app-relationships [name]="item.name" (choose)="visit($event)"/>
          </article>
        } @else {<article class="panel"><p>{{ name() }} est absent du catalogue chargé.</p>
          <a routerLink="/exoplanetes" [queryParams]="{objet:name()}">Rechercher dans le catalogue NASA →</a></article>}
      </div>
    </main>`,
  styles:[`.list{max-height:28rem;overflow:auto;padding-inline-end:4px}.list button{width:100%;text-align:start}`]
})
export class GraphComponent {
  readonly state=inject(ResearchState);
  readonly db=inject(CosmicEntityService);
  readonly name=signal('Jupiter');
  constructor(){
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(p=>this.name.set(p.get('objet')||'Jupiter'));
  }
  readonly visited=signal<string[]>([]);
  visit(name:string){
    const previous=this.name();
    this.visited.update(list=>[...new Set([previous,...list])].filter(n=>n!==name).slice(0,6));
    this.name.set(name);
  }
  readonly type=signal('');
  readonly query=signal('');
  readonly results=computed(()=>this.db.search(this.query(),this.type()));
  readonly selected=computed(()=>this.db.index().get(this.name()));
}

import { models } from '../cosmic/registry';
import { Provenance } from '../../core/provenance';
import { registry } from '../../core/registry';
import { OrbitalTrack } from '../satellites/satellites.service';
import { Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { normalize } from '../../core/body-facts';
import { navigation } from '../../core/navigation';
import { navigationLabels } from '../../core/navigation-labels';
import { PreferencesService } from '../../core/preferences.service';
import { Workspace } from '../../core/workspace';
import { CosmicEntityService } from '../graph/cosmic-graph';

@Component({
  selector:'app-lookup', imports:[RouterLink],
  template:`
    <div class="module">
      <div class="row between"><h2>Recherche globale</h2><button (click)="dismiss.emit()" aria-label="Fermer la recherche">Échap</button></div>
      <input #field type="search" aria-label="Module, satellite, source, astre ou projet" placeholder="Module, satellite, source, astre ou projet…" maxlength="140"
        (input)="query.set(field.value)" (keydown.enter)="first()">
      <div class="results" #list>
        @if(routes().length){<p class="kicker">{{ term()?'Espaces':'Accès rapide' }}</p>}
        @for(r of routes();track r.path){
          <a [routerLink]="'/'+r.path" (click)="dismiss.emit()"><svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="r.icon"/></svg>{{ labels()[r.path]??r.title }}</a>
        }
        @if(science().length){<p class="kicker">Modèles scientifiques</p>}
        @for(m of science();track m.id){<a routerLink="/simulateur" [queryParams]="{model:m.id}" (click)="dismiss.emit()">{{ m.name }} <small>{{ m.domain }}</small></a>}
        @if(satellites().length){<p class="kicker">Satellites · ouvrir et charger les éléments</p>}
        @for(o of satellites();track o.id){
          <a routerLink="/satellites" (click)="track.query.set('');track.load(o);dismiss.emit()">{{ o.name }} <small>NORAD {{ o.id }}</small></a>
        }
        @if(feeds().length){<p class="kicker">Sources de données</p>}
        @for(r of feeds();track r[0]){
          <a routerLink="/echange" [queryParams]="{source:r[0]}" (click)="dismiss.emit()">{{ r[2] }} <small>{{ r[1] }}</small></a>
        }
        @if(entities().length){<p class="kicker">Catalogue chargé</p>}
        @for(e of entities();track e.name){
          <a routerLink="/connaissances" [queryParams]="{objet:e.name}" [skipLocationChange]="e.source.url.startsWith('/')" (click)="dismiss.emit()">{{ e.name }}<small>{{ e.type }}</small></a>
        }
        @if(runs().length){<p class="kicker">Dossiers de cet onglet</p>}
        @for(r of runs();track r.id){
          <a routerLink="/provenance" [queryParams]="{dossier:r.id}" (click)="dismiss.emit()">{{ r.title }} <small>{{ r.domain }}</small></a>
        }
        @if(projects().length){<p class="kicker">Projets locaux</p>}
        @for(p of projects();track p.id){
          <a routerLink="/projets" [queryParams]="{projet:p.id}" (click)="dismiss.emit()">{{ p.name }}</a>
        }
        @if(docs().length){<p class="kicker">Ressources du projet actif</p>}
        @for(d of docs();track d.id){
          <a routerLink="/projets" [queryParams]="{projet:d.project,ressource:d.id}" (click)="dismiss.emit()">{{ d.title }}<small>{{ d.kind }} · v{{ d.version }}</small></a>
        }
        @if(!science().length&&!runs().length&&!routes().length&&!feeds().length&&!satellites().length&&!entities().length&&!projects().length&&!docs().length){<p role="status">Aucune correspondance locale.</p>}
      </div>
      <small>Entrée ouvre le premier résultat. Tab parcourt les liens.</small>
    </div>`,
  styles:[`
    .module{padding:20px}h2{margin:0}input{margin-block:14px 6px;width:100%;font-size:16px}
    .results{max-height:49dvh;overflow:auto;padding:5px;overscroll-behavior:contain}
    .kicker{margin-top:12px}a{display:flex;align-items:center;gap:12px;padding:10px;border-radius:10px;overflow-wrap:anywhere}
    a:hover,a:focus-visible{background:#24436a;color:white;text-decoration:none}
    a small{margin-inline-start:auto}svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;flex:none}
  `]
})
export class LookupComponent{
  readonly dismiss=output<void>();
  private readonly graph=inject(CosmicEntityService);
  private readonly workspace=inject(Workspace);
  private readonly preferences=inject(PreferencesService);
  private readonly field=viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly list=viewChild.required<ElementRef<HTMLElement>>('list');
  readonly labels=computed(()=>navigationLabels[this.preferences.value().locale].destinations);
  readonly query=signal('');
  readonly term=computed(()=>normalize(this.query()));
  readonly science=computed(()=>this.term()?models.filter(m=>normalize(m.id+' '+m.name+' '+m.domain+' '+m.description).includes(this.term())):[]);
  readonly routes=computed(()=>this.term()?navigation.filter(r=>normalize([r.path,r.title,this.labels()[r.path]].join(' ')).includes(this.term())):
    navigation.filter(r=>['recherche','donnees','projets','pilotage','alertes'].includes(r.path)));
  readonly track=inject(OrbitalTrack);
  readonly satellites=computed(()=>this.term()?this.track.catalogue().filter(o=>normalize(o.name+' '+o.id).includes(this.term())).slice(0,8):[]);
  readonly feeds=computed(()=>this.term()?registry.filter(r=>normalize(r.slice(0,4).join(' ')).includes(this.term())).slice(0,7):[]);
  readonly entities=computed(()=>this.term()?this.graph.search(this.term(),'').slice(0,12):[]);
  private readonly audit=inject(Provenance);
  readonly runs=computed(()=>this.term()?this.audit.entries().filter(r=>normalize(r.domain+' '+r.title).includes(this.term())).slice(0,8):[]);
  readonly projects=computed(()=>this.workspace.projects().filter(p=>normalize(p.name).includes(this.term())).slice(0,8));
  readonly docs=computed(()=>this.term()?this.workspace.documents().filter(d=>normalize(d.title).includes(this.term())).slice(0,8):[]);
  constructor(){afterNextRender(()=>this.field().nativeElement.focus());}
  first(){this.list().nativeElement.querySelector('a')?.click();}
}

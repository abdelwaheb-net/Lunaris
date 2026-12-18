import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lab } from './lab';
import { ViewerComponent } from './viewer.component';
import { visual } from './frame';
import { lookup } from './registry';

@Component({
  imports:[RouterLink,ViewerComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Immersive Cosmic Reality</p><h1>Explorer les simulations</h1>
        <p>Les scènes utilisent les coordonnées du modèle ou sa projection pédagogique. Le zoom est propre à chaque scène.</p></header>
      <div class="row">
        @for(m of shortcuts;track m.id){<a class="btn" routerLink="/simulateur" [queryParams]="{model:m.id}">{{ m.name }} →</a>}
      </div>
      @if(current();as item){
        <section class="panel stack">
          <label>Expérience<select #pick (change)="db.selected.set(pick.value)">
            @for(j of available();track j.id){<option [value]="j.id" [selected]="item.id===j.id">{{ j.spec.name }} · {{ stamp(j.at) }}</option>}
          </select></label>
          @for(r of [item];track r.id){<app-cosmic-viewer [run]="r"/>}
          <p>{{ description() }}</p>
          <a routerLink="/simulateur" [queryParams]="{run:item.id}">Paramètres, hypothèses et courbes →</a>
        </section>
      }@else{<article class="panel"><h2>Aucune scène calculée</h2><p>Choisissez un modèle ci-dessus et lancez une expérience ou reprenez une archive.</p>
        <a routerLink="/calculs">Reprendre un scénario →</a></article>}
      <div class="row"><a routerLink="/planetarium">Planétarium →</a><a routerLink="/operations">Opérations 3D →</a></div>
    </main>`
})
export class ImmersionComponent{
  readonly db=inject(Lab);
  readonly shortcuts=visual.map(id=>lookup(id)!);
  readonly available=computed(()=>this.db.completed().filter(j=>visual.includes(j.spec.model)));
  readonly current=computed(()=>this.available().find(j=>j.id===this.db.selected())??this.available()[0]);
  readonly description=computed(()=>lookup(this.current()?.spec.model??'')?.limits);
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
}

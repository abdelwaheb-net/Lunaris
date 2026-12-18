import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lab, numberLabel } from '../cosmic/lab';
import { UniverseHistoryEngine } from './history';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Du plasma primordial au futur solaire</p><h1>Cosmic Time Machine</h1></header>
      @let era=history.current();
      <article class="panel epoch stack" aria-live="polite">
        <div class="row"><span class="tag">{{ era.basis }}</span><span class="mono">{{ era.when }}</span></div>
        <h2>{{ era.title }}</h2><p>{{ era.text }}</p><small>{{ era.limit }}</small>
        <div class="row"><a [href]="era.source.url" rel="noopener" target="_blank">{{ era.source.name }} ↗</a>
          @if(era.route){<a [routerLink]="era.route">Explorer le sujet →</a>}</div>
      </article>
      <section class="panel stack">
        <div class="row between"><button (click)="history.move(history.index()-1)" [disabled]="!history.index()">← Précédent</button>
          <b>{{ history.index()+1 }} / {{ history.eras.length }}</b>
          <button (click)="history.move(history.index()+1)" [disabled]="history.index()===history.eras.length-1">Suivant →</button></div>
        <label>Étapes chronologiques · intervalles non proportionnels
          <input #timeline type="range" min="0" [max]="history.eras.length-1" step="1" [value]="history.index()" (input)="history.move(+timeline.value)"></label>
        <div class="grid">@for(e of history.eras;track e.title;let i=$index){
          <button [attr.aria-pressed]="history.index()===i" (click)="history.move(i)">{{ i+1 }} · {{ e.title }}</button>
        }</div>
        <small>Repères NASA consultés le 18 décembre 2026. Cette frise est indépendante de l’horloge du site.</small>
      </section>
      <div class="split">
        <section class="panel stack"><h2>Comparer avec une autre période</h2>
          <select aria-label="Seconde période" #other (change)="compare.set(+other.value)">
            @for(e of history.eras;track e.title){<option [selected]="$index===compare()" [value]="$index">{{ e.title }}</option>}
          </select>
          @let ref=history.eras[compare()];
          <small>{{ era.title }} · {{ era.basis }} · {{ era.when }}</small>
          <small>{{ ref.title }} · {{ ref.basis }} · {{ ref.when }}</small>
          <p>{{ ref.text }}</p><small>{{ ref.limit }}</small>
          <a [href]="ref.source.url" target="_blank" rel="noopener noreferrer">{{ ref.source.name }} ↗</a>
        </section>
        <section class="panel stack">
          <h2>Expansion · simulation indépendante</h2>
          @if(expansion();as r){
            @let out=r.result!;
            <small>{{ r.spec.name }} · H₀ {{ r.spec.params['h'] }} km/s/Mpc · Ωₘ {{ r.spec.params['omega'] }}</small>
            @for(k of [0,1];track k){
              @let i=indices()[k];
              <label>Époque {{ k+1 }} · {{ fmt(out.x.values[i]) }} Gyr · {{ i===100?'Présent du modèle':i>100?'Projection':'Reconstruction' }}
                <input type="range" #at min="0" max="200" [value]="i" (input)="move(k,+at.value)"></label>
              <p>a = {{ fmt(out.curves[0].values[i]) }} · séparation {{ fmt(out.curves[2].values[i]) }} Mpc</p>
            }
            <b>Écart temporel · {{ delta() }} Gyr</b><small>Univers plat sans rayonnement. La frise historique n’est pas recalibrée par ces hypothèses.</small>
          }@else {<p>Lancez le modèle d’expansion pour mesurer l’écart entre deux âges et comparer des séparations physiques.</p>}
          <a routerLink="/simulateur" [queryParams]="{model:'expansion'}">Paramétrer l’expansion →</a>
        </section>
      </div>
    </main>`,
  styles:[`.epoch{min-height:330px;justify-content:center;position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(105deg,#0f1634,#1a1340)}.epoch::after{content:'';position:absolute;inset:-40% -12% -40% 42%;z-index:-1;background:radial-gradient(ellipse,#fff9d7 0,#fb9946aa 1%,#8c62ff66 5%,transparent 40%),repeating-radial-gradient(ellipse,transparent 0 9%,#c2b8ff25 9.2%,transparent 9.5%);transform:rotate(-28deg) scaleY(.48)}.epoch h2{font-size:clamp(1.8rem,4vw,3.4rem)}.epoch p,.epoch small{max-width:56ch;text-shadow:0 1px 4px #030414}.epoch p{font-size:1.08rem;line-height:1.7}`]
})
export class TimelineComponent{
  readonly history=inject(UniverseHistoryEngine);
  readonly compare=signal(4);readonly fmt=numberLabel;
  private readonly lab=inject(Lab);
  readonly expansion=computed(()=>this.lab.completed().find(r=>r.spec.model==='expansion'));
  readonly indices=signal([50,100]);
  move(k:number,i:number){this.indices.update(l=>l.map((v,j)=>j===k?i:v));}
  readonly delta=computed(()=>{
    const v=this.expansion()?.result?.x.values;
    return v?numberLabel(Math.abs(v[this.indices()[0]]-v[this.indices()[1]])):'—';
  });
}

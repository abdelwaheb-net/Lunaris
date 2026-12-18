import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lab, numberLabel } from './lab';
import { models, lookup } from './registry';
import { normalize } from '../../core/body-facts';

@Component({
  selector:'app-experiments',imports:[RouterLink],
  template:`
  <section class="console stack">
    <div class="row between">
      <div><p class="kicker">Laboratoire numérique</p><h2>Mes expériences</h2></div>
      <div class="row"><a class="btn primary" routerLink="/simulateur">+ Nouvelle expérience</a>
        <a routerLink="/modelisation">Assistance scientifique →</a></div>
    </div>
    <div class="strip">
      <a routerLink="/modeles"><b>{{ models.length }}</b> modèles référencés</a>
      <a routerLink="/calculs"><b>{{ db.pool.active() }} / {{ db.pool.limit }}</b> workers occupés</a>
      <a routerLink="/calculs"><b>{{ db.pool.pending() }}</b> tâches en attente</a>
      <a routerLink="/confrontation"><b>{{ db.comparisons().length }}</b> comparaisons récentes</a>
    </div>
    @if(db.latest();as latest){
      @if(ack()!==latest.id){
        <div class="row between notice" role="status"><a routerLink="/calculs">{{ latest.status }} · {{ latest.spec.name }} · {{ stamp(latest.finished!) }}</a>
          <button (click)="ack.set(latest.id)">Masquer</button></div>
      }
    }
    <div class="row between"><span class="kicker">{{ db.favorites().length?'Modèles favoris':'Explorer par domaine' }}</span>
      <a routerLink="/modeles">Parcourir le registre →</a></div>
    <div class="shelf">
      @for(m of picks();track m.id){
        <a routerLink="/simulateur" [queryParams]="{model:m.id}">
          <small>0{{ $index+1 }} · {{ m.domain }}</small><strong>{{ m.name }}</strong><span>{{ m.fidelity }}</span>
        </a>
      }
    </div>
    @if(db.runs().length){
      <div class="row between"><h3>Activité de cet onglet</h3>
        <input type="search" aria-label="Filtrer les expériences" #q (input)="term.set(q.value)" placeholder="Filtrer les expériences…"></div>
      @for(r of rows();track r.id){
        <div class="row between rule">
          <a [routerLink]="r.result?'/simulateur':'/calculs'" [queryParams]="r.result?{run:r.id}:null">{{ r.spec.name }}</a>
          <small>{{ stamp(r.at) }} · {{ r.status }}</small>
          @if(r.result;as out){<span>{{ out.curves[0].label }} · max {{ peak(out.curves[0].values) }} {{ out.curves[0].unit }}</span>}
          @else if(!r.finished){<progress max="100" [value]="r.progress"></progress>}
        </div>
      } @empty{<small>Aucune exécution pour ce filtre.</small>}
    }
    @if(db.comparisons()[0];as study){
      <a routerLink="/provenance" [queryParams]="{dossier:study.trace}">{{ study.title }} · {{ study.count }} mesures · RMSE {{ fmt(study.rmse) }} {{ study.unit }} · {{ stamp(study.at) }} →</a>
    }
    <small>Calcul local sur demande · {{ db.remote?.label||'aucun moteur distant configuré' }}</small>
  </section>`,
  styles:[`
    .console{padding:clamp(16px,2.5vw,30px);border:1px solid #83caff4a;border-radius:24px;overflow:hidden;
      background:radial-gradient(ellipse at 85% 0,#21579a45,transparent 58%),linear-gradient(120deg,#071a2f,#10112b)}
    .strip,.shelf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
    .strip a{display:grid;gap:4px;color:#bdc9e4;font-size:13px;border-inline-start:2px solid #74deee7d;padding-inline-start:12px}
    .strip b{color:#ecf8ff;font:500 clamp(21px,2vw,28px) monospace}
    .shelf a{display:grid;gap:10px;position:relative;isolation:isolate;overflow:hidden;border-radius:14px;
      background:linear-gradient(145deg,#0b2340,#102035);border:1px solid #8abfea3d;padding:15px;min-height:132px;align-content:space-between}
    .shelf a:after{content:'';position:absolute;z-index:-1;width:116px;height:116px;right:-50px;top:-56px;
      background:radial-gradient(circle at 38% 72%,#24456f,transparent 65%);box-shadow:0 0 28px #009dff44,0 0 0 12px #36aaff11,0 0 0 25px #36aaff09;border:1px solid #76deff57;border-radius:50%}
    .shelf a:nth-child(2n){background:linear-gradient(135deg,#1a1940,#191735)}
    .shelf strong{font-size:16px;color:#e4f3ff}.shelf span{font-size:12px}.shelf a:hover{border-color:#72e4ff;text-decoration:none}
    .notice{background:#08112a;padding:10px 15px;border-radius:13px}
    @media(max-width:950px){.strip,.shelf{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:450px){.shelf{grid-template-columns:1fr}.shelf a{min-height:auto}}
  `]
})
export class ConsoleComponent{
  readonly db=inject(Lab);readonly models=models;readonly fmt=numberLabel;
  readonly term=signal('');readonly ack=signal('');
  readonly rows=computed(()=>this.db.runs().filter(r=>normalize(r.spec.name+' '+r.status+' '+r.spec.model).includes(normalize(this.term()))).slice(0,5));
  readonly picks=computed(()=>(this.db.favorites().length?this.db.favorites():['web','encounter','world','hole']).slice(0,4).map(id=>lookup(id)!));
  peak(v:number[]){return numberLabel(Math.max(...v));}
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
}

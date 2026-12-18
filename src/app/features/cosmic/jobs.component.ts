import { PlotComponent } from './plot.component';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocumentInfo } from '../../core/workspace';
import { Grid } from '../simulation/grid';
import { Lab } from './lab';
import { lookup, Recipe } from './registry';

@Component({
  imports:[RouterLink,PlotComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Distributed Cosmic Computing · exécution locale</p><h1>Centre de calcul</h1></header>
      <div class="grid">
        <article class="panel"><h2>{{ db.pool.active() }} / {{ db.pool.limit }} workers</h2><p>{{ db.pool.pending() }} en attente · délais de 30 s par calcul</p></article>
        <article class="panel"><h2>{{ db.completed().length }} expériences</h2><p>{{ grid.jobs().length }} scénarios orbitaux</p>
          <a routerLink="/simulations">Grille orbitale 7.0 →</a></article>
        <article class="panel"><h2>Moteur externe</h2><p>{{ db.remote?.label||'Non configuré' }}</p>
          <small>{{ db.remoteStatus()||'Aucune requête distante dans cet onglet.' }}</small>
          @if(db.ticket()){<p>{{ db.ticket() }}</p><div class="row">
            @if(db.remoteStatus()==='complete'&&canReadResult){<button (click)="db.external('result')">Récupérer la série</button>}<button (click)="db.external('status')">Consulter</button><button (click)="db.external('cancel')">Annuler à distance</button></div>}
        </article>
      </div>
      @if(db.externalResult();as data){
        <section class="panel stack"><h2>Série distante · {{ data.engine }}</h2>
          <p>{{ data.model }} · {{ data.version }} · {{ data.method }}</p>
          <app-science-plot [lines]="[{title:data.engine,x:data.x,y:data.y,color:'#dc8cff'}]" [xlabel]="data.xUnit" [ylabel]="data.yUnit"/>
          <small>{{ data.limits }} · résultat externe à vérifier</small>
        </section>
      }
      <section class="panel stack">
        <div class="row between"><h2>Reproduire une expérience</h2><a routerLink="/simulateur">Nouvelle expérience →</a></div>
        <small>Charger un export lunaris-cosmic-1 ou une simulation du projet actif. Les résultats reçus sont ignorés. Les paramètres sont vérifiés avant toute exécution.</small>
        <label>Fichier JSON · 12 Mio maximum<input type="file" #file accept=".json" (change)="readFile(file.files?.item(0));file.value=''"></label>
        @if(archived().length){
          <details><summary>Archives de {{ db.workspace.active()?.name }}</summary>
            @for(d of archived();track d.id){<button (click)="load(d)">{{ d.title }} · {{ date(d.created) }}</button>}
          </details>
        }
        @if(candidate();as c){
          <p>{{ c.name }} · {{ c.model }} · {{ c.version }} · {{ c.source }}</p>
          <div class="row">@for(f of fields(c);track f.key){<small>{{ f.label }} · {{ c.params[f.key] }} {{ f.unit }}</small>}</div>
          <div class="row"><button class="primary" (click)="db.run(c)">Recalculer localement</button>
            <a routerLink="/simulateur" [queryParams]="{model:c.model}" (click)="db.propose(c)">Modifier les paramètres →</a></div>
        }
        <p role="status">{{ info()||db.message() }}</p>
      </section>
      <div class="row between"><h2>Exécutions récentes</h2>
        <select #f aria-label="État du calcul" (change)="filter.set(f.value)"><option value="">Tous les états</option>
          @for(s of ['Calcul','En file','Terminé','Échec','Annulé'];track s){<option>{{ s }}</option>}</select>
      </div>
      @for(j of rows();track j.id){
        <article class="panel stack">
          <div class="row between"><b>{{ j.spec.name }} · {{ j.spec.model }}</b><span class="tag">{{ j.status }}</span></div>
          <small>{{ date(j.at) }} · {{ j.finished!==undefined?(j.finished-j.at)+' ms avec attente':'En attente de fin' }} · {{ j.id }}</small>
          @if(!j.finished){
            <progress [value]="j.progress" max="100"></progress><button (click)="db.pool.cancel(j.id)">Annuler</button>
          }@else{
            <div class="row">
              @if(j.result){
                <a routerLink="/simulateur" [queryParams]="{run:j.id}">Voir les résultats →</a>
                <button (click)="db.export(j)">Exporter</button>
              }
              <button (click)="db.run(j.spec)">Relancer</button>
              @if(supports(j.spec)){
                <button [disabled]="db.busy()" (click)="db.external('submit',j.spec)">Demander un calcul distant</button>
              }
            </div>
          }
        </article>
      }@empty{<p>Aucune exécution de modélisation pour cette sélection.</p>}
      <a routerLink="/provenance">Journal et intégrité →</a>
    </main>`
})
export class JobsComponent{
  readonly grid=inject(Grid);readonly db=inject(Lab);readonly info=signal('');
  readonly candidate=signal<Recipe|null>(null);readonly filter=signal('');
  readonly archived=computed(()=>this.db.workspace.documents().filter(d=>d.kind==='Simulation'));
  readonly rows=computed(()=>this.db.runs().filter(j=>!this.filter()||j.status===this.filter()));
  get canReadResult(){return typeof this.db.remote?.result==='function';}
  supports(s:Recipe){return this.db.remote?.models.includes(s.model+'@'+s.version)??false;}
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  fields(s:Recipe){return lookup(s.model)!.fields;}
  private token=0;
  async load(doc:DocumentInfo){
    const token=++this.token;this.info.set('');this.candidate.set(null);
    try{
      const body=await this.db.workspace.content(doc);
      if(token===this.token&&this.db.workspace.active()?.id===doc.project)this.candidate.set(this.db.decode(body.data));
    }catch{if(token===this.token)this.info.set('Cette archive ne correspond pas à un modèle local compatible.');}
  }
  async readFile(file?:File|null){
    if(!file)return;
    const token=++this.token;this.info.set('');this.candidate.set(null);
    try{
      if(file.size>12*1024*1024)throw new Error();
      const data:unknown=JSON.parse(await file.text());
      if(token===this.token)this.candidate.set(this.db.decode(data));
    }catch{if(token===this.token)this.info.set('Dossier incompatible, version absente ou fichier trop grand.');}
  }
}

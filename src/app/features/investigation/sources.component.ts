import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { exportJson } from '../../core/research-state';
import { normalize } from '../../core/body-facts';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { Investigation } from './investigation';
import { Article, Literature, conflicts, extract, secureUrl } from './literature';
import { Study } from './study';

@Component({
  selector:'app-study-sources',imports:[RouterLink],styleUrl:'./research.css',
  template:`
    @let s=study();
    <div class="research-grid">
      <section class="panel stack"><p class="kicker">Recherche documentaire</p>
        <h2>Ajouter des sources</h2>
        <label>Hôte NASA PS<input #host list="hostList" [value]="hostName()" maxlength="90"></label>
        <datalist id="hostList">@for(h of hosts();track h){<option [value]="h"></option>}</datalist>
        <div class="row"><button (click)="search('local',host.value)">Extrait embarqué</button>
          <button (click)="search('nasa',host.value)">Interroger NASA TAP ↗</button></div>
        <small>Extrait du 18 décembre 2026 pour TRAPPIST-1. Un catalogue chargé peut contenir des estimations.</small>
        <label>Recherche bibliographique publique<input #q maxlength="160" placeholder="Termes publics, titre ou DOI"></label>
        <button (click)="search('crossref',q.value)">Rechercher sur Crossref ↗</button>
        <small>Seul le texte du champ choisi est transmis après confirmation. Ne saisissez aucune donnée confidentielle.</small>
        @if(busy()){<button (click)="cancel()">Interrompre</button>}
        <p role="status">{{ message() }}</p>
        <div class="scroller">
          @for(a of results();track $index){<article class="rule">
            <a [href]="a.url" target="_blank" rel="noopener noreferrer">{{ a.title }} ↗</a>
            <p>{{ a.authors }} {{ a.date }} · {{ a.summary||'Résumé absent' }}</p>
            <button [disabled]="engine.locked()" (click)="engine.addArticle(s,a)">Retenir cette notice</button>
          </article>}
        </div>
        <details><summary>Analyser un résumé fourni</summary>
          <div class="stack">
            <label>Titre<input #title maxlength="240"></label><label>Référence HTTPS<input #link maxlength="600"></label>
            <label>Résumé dont vous disposez des droits<textarea #abstract maxlength="12000" rows="6"></textarea></label>
            <button [disabled]="engine.locked()" (click)="add(title.value,link.value,abstract.value)">Extraire et conserver les passages</button>
          </div>
        </details>
        <a routerLink="/recherche">Recherche astronomique antérieure →</a>
      </section>
      <section class="panel stack">
        <div class="row between"><h2>Bibliographie · {{ s.articles.length }}</h2>
          @if(s.articles.length){<button (click)="download()">Exporter JSON</button>}</div>
        <p>Les phrases sont extraites par mots-clés du résumé disponible. Relire la publication originale pour confirmer la méthode et le contexte.</p>
        <label>Filtrer les travaux retenus<input #filter (input)="term.set(filter.value)"></label>
        @for(flag of conflicts();track $index){<p class="alert">{{ flag }}</p>}
        <div class="shelf">
          @for(a of visible();track $index){
            <article class="note stack">
              <small>{{ a.date||'Date non renseignée' }} · {{ a.authors||'Voir la notice' }}</small>
              <h3><a [href]="a.url" target="_blank" rel="noopener noreferrer">{{ a.title }} ↗</a></h3>
              <p>{{ a.summary||'Résumé absent' }}</p>
              <b>Méthode · extrait</b><p>{{ a.method||'Non identifiée' }}</p>
              <b>Résultat ou mesure</b><p>{{ a.result||'Non identifié' }}</p>
              <small>{{ a.origin }} · {{ a.retrieved }}</small>
              @if(a.references.length){
                <details><summary>{{ a.references.length }} références DOI</summary>
                  @for(ref of a.references;track $index){<p><a [href]="ref" target="_blank" rel="noopener noreferrer">{{ ref }} ↗</a></p>}
                </details>
              }
            </article>
          }@empty{<p>Aucune notice retenue pour cette sélection.</p>}
        </div>
      </section>
    </div>`
})
export class SourcesComponent{
  readonly study=input.required<Study>();readonly engine=inject(Investigation);
  private readonly service=inject(Literature);private readonly planets=inject(ExoplanetsService);
  readonly hosts=computed(()=>[...new Set(this.planets.all().map(p=>p.host))].sort());
  readonly hostName=computed(()=>this.planets.all().find(p=>p.name===this.study().object?.name)?.host??
    this.hosts().find(h=>normalize(this.study().question).includes(normalize(h)))??this.planets.current().host);
  readonly results=signal<Article[]>([]);readonly message=signal('');readonly busy=signal(false);readonly term=signal('');
  readonly conflicts=computed(()=>conflicts(this.study().articles));
  readonly visible=computed(()=>this.study().articles.filter(a=>normalize([a.title,a.authors,a.summary,a.method,a.result].join(' ')).includes(normalize(this.term()))).sort((a,b)=>b.date.localeCompare(a.date)));
  private controller?:AbortController;
  cancel(){this.controller?.abort();this.busy.set(false);this.message.set('Recherche annulée.');}
  ngOnDestroy(){this.controller?.abort();}
  async search(source:string,text:string){
    if(!text.trim()||this.busy())return;
    if(source!=='local'&&!window.confirm('Transmettre ce texte à '+(source==='nasa'?'NASA TAP':'Crossref')+' ? '+text))return;
    const controller=this.controller=new AbortController();
    this.results.set([]);this.message.set('Recherche en cours…');this.busy.set(true);
    try{
      const response=source==='crossref'?await this.service.crossref(text,controller.signal):
        await this.service.nasa(text.trim(),source==='nasa',controller.signal);
      if(!controller.signal.aborted){this.message.set(response.message);this.results.set(response.items);}
    }catch{if(!controller.signal.aborted)this.message.set('Source indisponible, débit limité ou réponse incompatible. Aucun résultat ajouté.');}
    finally{if(this.controller===controller)this.busy.set(false);}
  }
  add(title:string,url:string,abstract:string){
    if(!title.trim()||!secureUrl(url)||!abstract.trim()){this.message.set('Titre, lien HTTPS et résumé requis.');return;}
    this.engine.addArticle(this.study(),{title,url,authors:'',date:'',references:[],origin:'Résumé fourni, référence non vérifiée',
      retrieved:new Date().toISOString(),...extract(abstract)});
  }
  download(){exportJson('bibliographie-'+this.study().id,this.study().articles);}
}

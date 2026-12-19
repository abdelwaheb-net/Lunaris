import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { normalize } from '../../core/body-facts';
import { DocumentInfo } from '../../core/workspace';
import { Ecosystem, changes, Snapshot } from './ecosystem';
import { category } from './records';

@Component({
  imports:[RouterLink],styleUrl:'./universal.css',
  template:`
    <main class="module stack">
      <header class="hero"><p class="kicker">Cosmic Civilization Digital Twin</p><h1>Jumeau scientifique</h1>
        <p>{{ db.graph().nodes.length }} éléments · {{ db.graph().edges.length }} relations · assemblage {{ date(db.graph().at) }}</p>
        <small>Graphe des informations disponibles. Pour les notices sans date d’origine, la date d’assemblage indique uniquement la consultation locale.</small>
      </header>
      @let focus=selected();
      <div class="columns">
        <aside class="panel stack">
          <label>Rechercher<input #q type="search" (input)="term.set(q.value)" placeholder="Mars, agent, théorie…"></label>
          <label>Échelle<select #scope (change)="type.set(scope.value)"><option value="">Toutes les familles</option>
            @for(k of types();track k){<option>{{ k }}</option>}</select></label>
          <div class="row"><button (click)="go('home')">Vue générale</button><button [disabled]="!trail().length" (click)="back()">Retour</button></div>
          <div class="scroll stack">
            @for(n of matches();track n.id){<button class="entry" [attr.aria-pressed]="focus.id===n.id" (click)="go(n.id)">{{ n.name }}<small>{{ n.type }} · {{ n.status }}</small></button>}
          </div><small>80 premiers résultats du filtre.</small>
        </aside>
        <div class="stack">
          <section class="panel stack">
            <p class="kicker">{{ focus.type }} · {{ focus.status }}</p><h2>{{ focus.name }}</h2>
            <p>{{ focus.detail }}</p><small>{{ focus.source }} · {{ focus.at?date(focus.at):'Date propre non renseignée' }}</small>
            <p class="caution">{{ focus.limits }}</p>
            <div class="row">
              <a [routerLink]="focus.route" [queryParams]="params()">Ouvrir le module →</a>
              @if(focus.url.startsWith('https://')){<a [href]="focus.url" target="_blank" rel="noopener noreferrer">Source ↗</a>}
              @if(focus.id.startsWith('obj/')){<a routerLink="/investigation" [queryParams]="{objet:focus.name}">Étudier cet objet →</a>}
            </div>
            <div class="row between"><b>{{ adjacent().length }} liens directs</b>
              <div class="row"><button [disabled]="page()===0" (click)="page.set(page()-1)">Précédent</button>
              <button [disabled]="(page()+1)*8>=adjacent().length" (click)="page.set(page()+1)">Suivant</button></div></div>
            @if(adjacent().length){
              <svg viewBox="0 0 520 244" class="map" role="img" aria-label="Voisinage du nœud, navigation également disponible dans la liste">
                @for(n of ring();track $index){
                  <line x1="260" y1="122" [attr.x2]="n.x" [attr.y2]="n.y" stroke="#6395d2" stroke-dasharray="4 4"/>
                  <g style="cursor:pointer" (click)="go(n.node.id)"><circle [attr.cx]="n.x" [attr.cy]="n.y" r="8" fill="#bca4ff"/>
                    <text [attr.x]="n.x" [attr.y]="n.y+21" font-size="11" text-anchor="middle" fill="white">{{ n.node.name.slice(0,17) }}</text></g>
                }
                <circle cx="260" cy="122" r="17" fill="#68e2ed"/><text x="260" y="156" text-anchor="middle" font-size="12" fill="white">{{ focus.name.slice(0,24) }}</text>
              </svg>
              @for(n of ring();track $index){<button class="entry" (click)="go(n.node.id)">
                {{ n.edge.a===focus.id?'→':'←' }} {{ n.edge.relation }} · {{ n.node.name }}
                <small>{{ n.edge.source }} · {{ n.edge.status }} · {{ n.edge.at?date(n.edge.at):'date inconnue' }}</small>
              </button>}
            }
          </section>
          <section class="panel stack"><h2>Évolution du contexte</h2>
            @for(line of db.issues();track $index){<p class="caution">{{ line }}</p>}
            <button [disabled]="store.busy()" (click)="freeze()">Archiver l’état privé</button>
            <p role="status">{{ store.notice() }}</p>
            @for(d of states();track d.id){<button (click)="compare(d)">Comparer à {{ date(d.created) }}</button>}
            @if(comparison();as c){<p>Nœuds · +{{ c.nodes.added }} / −{{ c.nodes.removed }} · {{ c.changed.length }} modifiés</p>
              <p>Relations · +{{ c.edges.added }} / −{{ c.edges.removed }}</p><small>{{ c.changed.slice(0,12).join(' · ') }}</small>}
            <small>Un changement peut venir de la sélection ou d’un catalogue rechargé. Les captures ne comprennent aucun fichier binaire.</small>
            <div class="row"><a routerLink="/jumeau">Terre et espace →</a><a routerLink="/modeles">Comparer les modèles →</a></div>
          </section>
        </div>
      </div>
    </main>`
})
export class EcosystemComponent{
  readonly db=inject(Ecosystem);readonly store=this.db.records;
  readonly id=signal('home');readonly term=signal('');readonly type=signal('');readonly trail=signal<string[]>([]);readonly page=signal(0);
  readonly index=computed(()=>new Map(this.db.graph().nodes.map(n=>[n.id,n] as const)));
  readonly types=computed(()=>[...new Set(this.db.graph().nodes.map(n=>n.type))].sort());
  readonly selected=computed(()=>this.index().get(this.id())??this.index().get('home')!);
  readonly matches=computed(()=>this.db.graph().nodes.filter(n=>(!this.type()||n.type===this.type())&&normalize(n.name+' '+n.detail+' '+n.status).includes(normalize(this.term()))).slice(0,80));
  readonly adjacent=computed(()=>this.db.graph().edges.filter(e=>e.a===this.selected().id||e.b===this.selected().id));
  readonly ring=computed(()=>{
    const list=this.adjacent().slice(this.page()*8,this.page()*8+8);
    return list.map((edge,i)=>{
      const angle=2*Math.PI*i/list.length;
      return {edge,node:this.index().get(edge.a===this.selected().id?edge.b:edge.a)!,x:260+177*Math.cos(angle),y:118+90*Math.sin(angle)};
    });
  });
  readonly states=computed(()=>this.store.rows().filter(d=>category(d)==='snapshot'));
  readonly previous=signal<{snapshot:Snapshot;project:string}|null>(null);
  readonly comparison=computed(()=>{const b=this.previous();return b&&b.project===this.store.space.active()?.id?changes(b.snapshot,this.db.graph()):null;});
  params(){
    const id=this.selected().id;
    if(id.startsWith('doc/'))return {version:id.slice(4)};
    if(id.startsWith('model/'))return {model:id.slice(6)};
    if(id.startsWith('obj/')&&this.selected().route==='/connaissances')return {objet:this.selected().name};
    return {};
  }
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  go(id:string){this.trail.update(t=>[this.id(),...t].slice(0,30));this.id.set(id);this.page.set(0);}
  back(){this.id.set(this.trail()[0]??'home');this.trail.update(t=>t.slice(1));this.page.set(0);}
  async compare(d:DocumentInfo){
    try{this.previous.set({snapshot:await this.store.read<Snapshot>(d,'snapshot'),project:d.project});}
    catch{this.store.notice.set('Capture indisponible.');}
  }
  freeze(){
    if(!window.confirm('Conserver dans ce projet les métadonnées visibles de la session, y compris les noms des sites et les références privées ?'))return;
    const g=this.db.graph();
    void this.store.write({kind:'snapshot',title:'Jumeau · '+this.date(g.at),summary:g.nodes.length+' éléments · '+g.edges.length+' relations',
      limits:'Métadonnées au moment de la consultation. Portée locale.',citations:[],data:g});
  }
}

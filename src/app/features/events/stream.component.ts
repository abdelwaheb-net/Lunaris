import { Component, computed, inject, signal } from '@angular/core';
import { CosmicStream, families } from './stream';
import { NotificationService } from '../notifications/notifications.service';

@Component({
  selector:'app-cosmic-stream',
  template:`
  <section class="panel stack">
    <div class="row between"><h2>Veille multi-sources</h2>
      <button (click)="db.refresh()">Actualiser GOES et DONKI</button>
      <button (click)="db.updates.set(0)">{{ db.updates() }} changements · marquer comme lus</button>
    </div>
    <small>GOES · {{ db.weather.flares.status() }} · DONKI · {{ db.weather.cme.status() }} · {{ db.revisions().length }} identifiants révisés à vérifier.
      Les données précédentes restent visibles en cas d’échec. Les rapprochements JPL chargés en défense planétaire apparaissent ici.</small>
    <details><summary>Ajouter des circulaires ou un catalogue</summary>
      <label>JSON local · 2 Mo · 300 entrées maximum<input type="file" accept=".json" #file (change)="db.import(file.files?.item(0));file.value=''"></label>
      <small>Objet ou liste · circulaire <a href="https://gcn.nasa.gov/circulars" target="_blank" rel="noopener">NASA GCN</a> ou format Lunaris avec id, title, type, target, url HTTPS, time en ms UTC, ra et dec en degrés J2000, detail facultatif.</small>
      <p role="status">{{ db.notice() }}</p>
    </details>
    <div class="row">
      <select #kind aria-label="Famille" (change)="type.set(kind.value)"><option value="">Toutes les familles</option>@for(k of families;track k){<option>{{ k }}</option>}</select>
      <input type="search" #q placeholder="Source ou objet" aria-label="Filtre de veille" (input)="search.set(q.value)">
      <button [attr.aria-pressed]="revised()" (click)="revised.set(!revised())">Révisions</button>
    </div>
    <div class="split">
      <div class="flow">@for(n of list();track n.id){
        <button [attr.aria-pressed]="selected()?.id===n.id" (click)="choice.set(n.id)">
          <small>{{ date(n.time,n.timing) }} · {{ n.source }}</small><b>{{ n.title }}</b>
        </button>
      } @empty {<p>Aucun événement dans les données chargées.</p>}</div>
      <div class="stack">
        <svg viewBox="0 0 360 180" aria-label="Ciel équatorial J2000, ascension droite décroissante, degrés">
          <path d="M0 90H360M0 45H360M0 135H360M90 0V180M180 0V180M270 0V180" stroke="#9fbdff35"/>
          @for(n of points();track n.id){
            <circle [attr.cx]="360-(n.ra??0)" [attr.cy]="90-(n.dec??0)" [attr.r]="selected()===n?4:2" [attr.fill]="selected()===n?'#ffd599':'#72ecff'" (click)="choice.set(n.id)"><title>{{ n.title }}</title></circle>
          }
        </svg>
        <small>J2000 · 360° → 0° · {{ points().length }} positions. Pour les phénomènes solaires, direction calculée du centre du Soleil.</small>
        @if(selected();as n){
          <h3>{{ n.type }} · {{ n.title }}</h3><p>{{ n.detail }}</p>
          <small>{{ n.id }} · {{ n.timing==='jour'?'Archive du':'Reçu le' }} {{ date(n.received,'instant') }}</small>
          <a [href]="n.url" target="_blank" rel="noopener noreferrer">{{ n.source }} ↗</a>
          @for(r of n.prior;track $index){<small class="warm">Version précédente · {{ date(r.time,r.timing) }} · {{ r.title }} · {{ r.detail }}</small>}
          @if(n.time>alerts.time.now()&&n.timing==='instant'){<button (click)="alerts.togglePin(n.time,n.title)">{{ alerts.pinned(n.time,n.title)?'Retirer le rappel':'Créer un rappel local' }}</button>}
          <small>Même cible ou source distincte à ±30 min pour les instants précis. Aucun lien causal établi.</small>
          @for(r of db.related(n);track r.id){<button (click)="open(r.id,q,kind)">{{ r.title }} · {{ r.source }}</button>}
        }
      </div>
    </div>
  </section>`,
  styles:['.flow{max-height:28rem;overflow:auto}.flow button{display:grid;gap:4px;text-align:start;width:100%;white-space:normal;margin-bottom:5px}svg{width:100%;background:#050e24;border-radius:15px}circle{cursor:pointer}']
})
export class StreamComponent{
  readonly db=inject(CosmicStream);readonly alerts=inject(NotificationService);
  readonly families=families;
  readonly type=signal('');readonly search=signal('');readonly choice=signal('');readonly revised=signal(false);
  readonly list=computed(()=>this.db.rows().filter(n=>(!this.type()||n.type===this.type())&&(!this.revised()||n.conflict)&&
    (n.source+' '+n.title+' '+n.target).toLowerCase().includes(this.search().toLowerCase())).sort((a,b)=>b.time-a.time));
  readonly selected=computed(()=>this.list().find(n=>n.id===this.choice())??this.list()[0]);
  readonly points=computed(()=>this.list().filter(n=>n.ra!==undefined&&n.dec!==undefined));
  date(t:number,mode:string){
    const iso=new Date(t).toISOString();
    return mode==='jour'?iso.slice(0,10):mode==='TDB'?iso.slice(0,16)+' TDB':(mode==='publication'?'Publié · ':'')+iso.slice(0,16)+' UTC';
  }
  open(id:string,q:HTMLInputElement,k:HTMLSelectElement){
    this.search.set(q.value='');this.type.set(k.value='');this.revised.set(false);this.choice.set(id);
  }
}

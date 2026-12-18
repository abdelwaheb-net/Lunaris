import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ResearchState } from '../../core/research-state';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { RelationshipsComponent } from '../graph/relationships.component';
import { DeepSpaceCatalog } from './catalog';
import { SurveyComponent } from './survey.component';
import { SkyObject } from './objects';

@Component({
  imports:[RelationshipsComponent,SurveyComponent,RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Atlas équatorial · J2000</p><h1>Deep Space</h1>
        <p>{{ db.objects().length }} entrées · sélection du 18 décembre 2026 et étoiles D3-Celestial · coordonnées de catalogue ou centres de champs</p></header>
      <div class="split">
        <article class="panel stack">
          <div class="grid">
            <label>Rechercher<input #q type="search" placeholder="M31, Orion, NGC…" (input)="query.set(q.value);page.set(0)"></label>
            <label>Classe<select #type (change)="family.set(type.value);page.set(0)"><option value="">Toutes</option>
              @for(t of db.types;track t){<option>{{ t }}</option>}</select></label>
          </div>
          <svg viewBox="0 0 720 360" role="img" aria-label="Carte équatoriale en degrés">
            @for(x of [60,120,180,240,300];track x){
              <path [attr.d]="'M'+(720-2*x)+' 0v360'"/><text [attr.x]="725-2*x" y="350">{{ x }}°</text>
            }
            @for(y of [-60,-30,0,30,60];track y){
              <path [attr.d]="'M0 '+(180-2*y)+'h720'"/><text x="5" [attr.y]="174-2*y">{{ y }}°</text>
            }
            @for(o of results();track o.name){
              <circle [attr.cx]="720-o.ra*2" [attr.cy]="180-o.dec*2" [attr.r]="o===selected()?8:o.name.startsWith('HIP ')?1.4:4"
                [attr.fill]="o===selected()?'#ffcf87':'#9fd6ff'" (click)="selectedName.set(o.name)"><title>{{ o.name }}</title></circle>
            }
          </svg>
          <small>Ascension droite croissante vers la gauche · déclinaison vers le haut. Les points proches peuvent se superposer.</small>
          <small>{{ results().length }} correspondances · page {{ page()+1 }}</small>
          <div class="row">@for(o of results().slice(page()*24,page()*24+24);track o.name){
            <button [attr.aria-pressed]="selected()===o" (click)="selectedName.set(o.name)">{{ o.name }}</button>
          } @empty {<p>Aucun résultat local. La fiche conserve la dernière sélection.</p>}</div>
          @if(results().length>24){
            <div class="row"><button (click)="page.set(page()-1)" [disabled]="!page()">Précédent</button>
              <button (click)="page.set(page()+1)" [disabled]="(page()+1)*24>=results().length">Suivant</button></div>
          }
          @if(db.stars.feed.status()==='error'){<button (click)="db.stars.load()">Recharger le catalogue stellaire</button>}
          <p>OpenNGC · Mattia Verga · adaptation en degrés sous <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>
        </article>
        @let obj=selected();
        <article class="panel stack">
          @if(obj.name!==selectedName()){
            <p class="warm">{{ selectedName() }} · {{ db.stars.feed.status()==='loading'?'chargement du catalogue':'objet indisponible' }}. Fiche affichée par défaut · {{ obj.name }}.</p>
          }
          <div class="row between"><span class="kicker">{{ obj.type }}</span><button (click)="state.toggle(obj.name)" [attr.aria-pressed]="state.favorites().includes(obj.name)">★ Favori</button></div>
          <h2>{{ obj.name }} · {{ obj.alias }}</h2>
          <b class="mono">{{ db.coordinates(obj) }}</b>
          <p>Hauteur géométrique estimée à {{ time.place().city }} · {{ time.format(time.minute(),'stamp') }} · {{ db.altitude(obj).toFixed(1) }}°
            <br>Précession incluse. Sans réfraction ni mouvement propre. Précision astrométrique non garantie.</p>
          <div class="row"><a [href]="obj.source.url" target="_blank" rel="noopener">{{ obj.source.name }} ↗</a>
            <a [href]="db.simbad(obj)" target="_blank" rel="noopener">SIMBAD ↗</a>
            <a [href]="db.gaia(obj)" target="_blank" rel="noopener">Gaia DR3 · champ de 3′, 50 sources max. (CSV) ↗</a></div>
          <app-relationships [name]="obj.name" [draw]="false" (choose)="show($event)"/>
          <a routerLink="/connaissances" [queryParams]="{objet:obj.name}">Voir dans le graphe →</a>
        </article>
      </div>
      <article class="panel stack">
        <div class="row between"><h2>Galerie comparative</h2>
          <label>Second champ<select #other (change)="reference.set(db.objects()[+other.value])">
            @for(o of db.objects();track o.name;let i=$index){<option [value]="i" [selected]="reference()===o">{{ o.name }} · {{ o.alias }}</option>}
          </select></label></div>
        <p>{{ reference().name }} · {{ reference().type }} · {{ db.coordinates(reference()) }} · séparation angulaire {{ db.separation(obj,reference()).toFixed(3) }}°</p>
        <div class="split"><app-survey [object]="obj"/><app-survey [object]="reference()"/></div>
      </article>
    </main>`,
  styles:[`svg{width:100%;background:radial-gradient(ellipse at 30% 50%,#232250,#05081a);border-radius:14px}path{stroke:#43517666}text{fill:#91a9c8;font:15px monospace}circle{cursor:pointer;stroke:#a5bcff66;stroke-width:2}circle:hover{fill:white}`]
})
export class DeepSpaceComponent{
  readonly time=inject(AstronomicalTimeService);
  readonly state=inject(ResearchState);
  readonly db=inject(DeepSpaceCatalog);
  private readonly router=inject(Router);
  private readonly initial=inject(ActivatedRoute).snapshot.queryParamMap.get('objet')||'M 31';
  readonly selectedName=signal(this.initial);
  readonly page=signal(0);
  readonly selected=computed<SkyObject>(()=>this.db.objects().find(o=>o.name===this.selectedName())??this.db.objects()[0]);
  readonly reference=signal(this.db.objects().find(o=>o.name==='M 51')!);
  readonly query=signal('');
  readonly family=signal('');
  readonly results=computed(()=>this.db.search(this.query(),this.family()));
  show(name:string){
    const obj=this.db.objects().find(o=>o.name===name);
    if(obj)this.selectedName.set(obj.name);
    else void this.router.navigate(['/connaissances'],{queryParams:{objet:name}});
  }
}

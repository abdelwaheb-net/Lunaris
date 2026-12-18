import { Component, inject } from '@angular/core';
import { NearEarthObjectsService } from './near-earth.service';

@Component({

  template:`
    <main class="module stack">
      <header><p class="kicker">Géocroiseurs · calendrier des passages terrestres</p><h1>Planetary Defense 2.0</h1></header>
      <section class="panel stack">
        <div class="row">
          <button (click)="db.reset()" [attr.aria-pressed]="!db.feed.data()">Archive locale</button>
          @if(db.available){
            <button (click)="db.load('Astéroïde')" [disabled]="db.feed.status()==='loading'">JPL · Astéroïdes</button>
            <button (click)="db.load('Comète')" [disabled]="db.feed.status()==='loading'">JPL · Comètes</button>
          } @else {<small>Passerelle JPL non configurée · aucun suivi en direct</small>}
        </div>
        @if(db.feed.status()==='loading'){<small>Réception JPL en cours. Archive locale affichée.</small>}
        @if(db.feed.status()==='error'){<p class="error">Passerelle ou données indisponibles. Archive locale affichée.</p>}
        @if(db.feed.data();as feed){
          <small>JPL CAD · reçu le {{ feed.received }} · instants TDB. Depuis 30 jours avant réception.
            Astéroïdes NEO jusqu’à 60 jours et 0,05 ua, comètes jusqu’à 365 jours et 0,5 ua.</small>
        } @else {
          <small><a href="https://neo.ssa.esa.int/computer-access" target="_blank" rel="noopener">ESA NEOCC ↗</a> · 36 passages sélectionnés au 18 décembre 2026, 11:52 UTC et un passage de comète documenté par la NASA.
            Les solutions orbitales peuvent avoir été révisées. Ce calendrier n’est pas exhaustif.</small>
        }
        <div class="grid"><label>Désignation<input #q type="search" [value]="db.query()" (input)="db.query.set(q.value)"></label>
          <label>Classe<select #kind [value]="db.kind()" (change)="db.kind.set(kind.value)">
            <option value="">Toutes</option><option>Astéroïde</option><option>Comète</option></select></label>
          <label>Par jour civil<select #period [value]="db.period()" (change)="db.period.set(period.value)">
            <option value="">Toutes les dates</option><option value="past">Historique</option><option value="next">Aujourd’hui UTC et après</option></select></label></div>
      </section>
      <div class="split">
        <article class="panel table"><h2>{{ db.rows().length }} approches</h2>
          <div class="scroll"><table><thead><tr><th>Date</th><th>Objet</th><th>Distance (km)</th></tr></thead>
          <tbody>@for(row of db.rows();track row){
            <tr><td>{{ row.date.replace('T',' ') }}</td><td><button [attr.aria-pressed]="db.item()===row" (click)="db.selected.set(row)">{{ row.name }}</button></td>
              <td>{{ row.km.toLocaleString('fr-FR') }}</td></tr>
          } @empty {<tr><td colspan="3">Aucune approche dans cette sélection.</td></tr>}</tbody></table></div>
        </article>
        @if(db.item();as item){
          <article class="panel stack">
            <span class="kicker">{{ item.kind }} · {{ item.date.replace('T',' ') }}</span><h2>{{ item.name }}</h2>
            <b class="metric">{{ item.km.toLocaleString('fr-FR') }} km</b>
            <small>Distance nominale au centre terrestre · vitesse relative {{ item.speed??'—' }} km/s</small>
            <p>Diamètre {{ item.estimated?'estimé':'catalogué' }} · {{ item.diameter??'—' }} m
              @if(item.diameterSigma!=null){ · σ {{ item.diameterSigma }} km}</p>
            @if(item.source){<a [href]="item.source" target="_blank" rel="noopener">NASA · distance arrondie ↗</a>}
            @if(item.solution){
              <p>Solution JPL {{ item.solution }} · distance à 3σ de {{ item.minimum??'—' }} à {{ item.maximum??'—' }} ua.
                Incertitude temporelle à 3σ · {{ item.timeSigma }}</p>
            } @else {<small>Incertitude orbitale absente de cet extrait.</small>}
            @if(db.projection();as orbit){
              <svg viewBox="-135 -135 270 270" role="img" aria-label="Projection héliocentrique sur l’écliptique J2000">
                <circle [attr.r]="orbit.r" fill="none" stroke="#6ea6f9" stroke-dasharray="4 2"/>
                <polyline [attr.points]="orbit.path" fill="none" stroke="#e4ba78" stroke-width="1.6"/>
                <circle r="4" fill="#ffe89e"/>
              </svg>
              @if(item.orbit;as elements){
                <small>Projection J2000 · ellipse osculatrice ESA en or, repère de 1 ua en bleu. Époque MJD {{ elements.epoch }}.
                  a = {{ elements.a.toFixed(4) }} ua · e = {{ elements.e.toFixed(4) }} · i = {{ elements.i.toFixed(2) }}°.
                  Le tracé ne fournit aucune position au passage.</small>
              }
            }
            <div class="row">
              <button [attr.aria-pressed]="db.comparison().includes(item)" (click)="db.compare(item)">Comparaison temporelle</button>
              @if(db.review(item);as reminder){
                <button (click)="db.alerts.togglePin(reminder.time,reminder.title,false,'/defense')" [attr.aria-pressed]="db.alerts.pinned(reminder.time,reminder.title)">Rappel de consultation la veille à 00 h UTC</button>
              }
            </div>
            <a [href]="db.sbdb(item)" rel="noopener" target="_blank">Orbite et incertitudes · JPL SBDB ↗</a>
          </article>
        }
      </div>
      @if(db.comparison().length){
        <section class="panel stack"><h2>Passages comparés · ordre des dates publiées</h2>
          @for(o of sorted();track o){
            <div class="row rule"><button (click)="db.compare(o)">Retirer {{ o.name }}</button><span>{{ o.date }} · {{ o.solution?'JPL TDB':o.source?'NASA':'ESA' }}</span>
              <b>{{ o.km.toLocaleString('fr-FR') }} km</b><small>{{ o.speed??'—' }} km/s</small></div>
          }
          <small>Quatre fiches au maximum. Les archives à la journée ne donnent pas l’heure précise. Les rappels sont personnels et ne signalent aucun danger.</small>
        </section>
      }
      <section class="panel stack"><h2>Évaluation officielle du risque</h2>
        @if(db.available){
          <button (click)="db.readSentry()" [disabled]="db.sentry.status()==='loading'">Consulter le catalogue Sentry publié</button>
          @if(db.sentry.status()==='error'){<p class="warm">Données Sentry indisponibles.</p>}
          @if(db.sentry.data();as s){
            <label>Rechercher par désignation · {{ s.rows.length }} fiches, récupération {{ s.received }}
              <input type="search" #filter [value]="db.filterSentry()" (input)="db.filterSentry.set(filter.value)"></label>
            @if(db.filterSentry().trim()){
              @for(r of db.solutions();track r.des){
                <p>{{ r.des }} · {{ r.span }} · probabilité cumulée publiée {{ r.ip.toExponential(3) }} · dernière observation {{ r.last }}</p>
              } @empty {<p>Aucune correspondance dans cet extrait. Aucune conclusion sur le risque.</p>}
            }
            <small>20 résultats maximum. Solutions virtuelles sur la période indiquée, sujettes à révision. Ces probabilités ne concernent pas nécessairement le passage choisi. Aucune alerte d’impact générée.</small>
          }
        }
        <p>La distance de passage seule ne permet pas de conclure à un impact. Lunaris ne calcule aucune probabilité de collision.</p>
        <div class="row"><a href="https://cneos.jpl.nasa.gov/sentry/" target="_blank" rel="noopener">JPL Sentry ↗</a>
          <a href="https://neo.ssa.esa.int/risk-list" target="_blank" rel="noopener">Liste de risque ESA ↗</a>
          <a href="https://ssd-api.jpl.nasa.gov/doc/cad.html" target="_blank" rel="noopener">Champs JPL CAD ↗</a></div>
      </section>
    </main>`,
  styles:[`.scroll{max-height:35rem;overflow:auto}svg{width:100%;max-height:280px;background:radial-gradient(ellipse,#20234b,#090b21);border-radius:14px}`]
})
export class DefenseComponent{
  readonly db=inject(NearEarthObjectsService);
  sorted(){return this.db.comparison().slice().sort((a,b)=>a.date.localeCompare(b.date));}
}

import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MissionStudies, radialStudy, specials } from './studies';
import { ArchiveComponent } from '../../shared/archive.component';
import { DocumentInput } from '../../core/workspace';

@Component({
  selector:'app-studies',imports:[RouterLink,ArchiveComponent],
  template:`
    <section class="panel stack">
      <h2>Transferts vers un rayon cible</h2>
      <p>Complément aux transferts planétaires. La date de départ choisie ci-dessus sert d’origine UTC. La position de la destination à l’arrivée reste inconnue.</p>
      <div class="grid">
        <label>Rayon à atteindre<select #dest (change)="index.set(+dest.value)">
          @for(d of options;track $index){<option [value]="$index">{{ d.name }}</option>}
        </select></label>
        @if(!index()){<label>Altitude de stationnement (km)<input type="number" min="160" max="36000" #h [value]="height()" (input)="height.set(h.valueAsNumber)"></label>}
      </div>
      @if(result();as r){
        <div class="split">
          <svg viewBox="-160 -160 320 320" role="img" aria-label="Demi-ellipse de transfert entre le cercle de départ et le rayon visé">
            <circle [attr.r]="r.start" stroke="#6388ba" fill="none"/><circle [attr.r]="r.end" stroke="#b28cfe" stroke-dasharray="4 3" fill="none"/>
            <polyline [attr.points]="r.path" fill="none" stroke="#6af4ed" stroke-width="2"/>
            <circle r="3" fill="#ffcf7d"/><circle [attr.cx]="r.start" r="3" fill="#fff"/><circle [attr.cx]="-r.end" r="3" fill="#caa6ff"/>
          </svg>
          <div>
            <span class="kicker">{{ r.lunar?'Terre au foyer':'Soleil au foyer' }} · simulation</span>
            <div class="metric">{{ r.flight.days.toFixed(3) }} jours</div>
            <p>Rayon atteint le {{ date(r.arrival) }} UTC · impulsion de départ idéale {{ r.flight.delta.toFixed(3) }} km/s.</p>
            @if(r.flight.c3!==null){<p>C₃ approché {{ r.flight.c3.toFixed(3) }} km²/s²</p>}
            <small>{{ r.flight.basis }}. Aucun rendez-vous ni fenêtre de lancement déduits.</small>
            <div class="row"><a [href]="r.flight.source" target="_blank" rel="noopener">Source ↗</a>
              <button (click)="studies.add(r.flight)">Mémoriser</button></div>
          </div>
        </div>
      } @else {<p class="warm">Vérifiez la date de départ et l’altitude entre 160 et 36 000 km.</p>}
      <small>C₃ = carré de la vitesse excédentaire relative à la planète de départ, estimée par différence des vitesses héliocentriques. Aucune validation pour le vol.</small>
      @if(studies.flights().length){
        <h3>Historique comparatif · 24 simulations au plus</h3>
        <div class="table"><table><thead><tr><th>Scénario</th><th>Départ UTC</th><th>Jours</th><th>Δv départ km/s</th><th>C₃ km²/s²</th></tr></thead>
          <tbody>@for(f of studies.flights();track $index){<tr><td>{{ f.name }}</td><td>{{ date(f.departure) }}</td>
            <td>{{ f.days.toFixed(2) }}</td><td>{{ f.delta.toFixed(3) }}</td><td>{{ f.c3?.toFixed(3)??'—' }}</td></tr>}</tbody></table></div>
        @if(studies.temporary()){<small>Historique temporaire.</small>}
        <div class="row"><button (click)="studies.download()">Exporter JSON</button><a routerLink="/intelligence">Analyser la mission →</a></div>
        <app-archive [capture]="capture"/>
      }
    </section>`,styles:[`svg{width:100%;max-height:300px;background:radial-gradient(ellipse,#112246,#050a19);border-radius:16px}`]
})
export class StudiesComponent{
  readonly after=input.required<string>();
  readonly studies=inject(MissionStudies);
  readonly options=specials;
  readonly index=signal(0);
  readonly height=signal(300);
  readonly result=computed(()=>{
    const date=this.after();
    return date>='1800-01-01'&&date<='2050-12-31'?radialStudy(this.index(),this.height(),Date.parse(date+'T00:00:00Z')):null;
  });
  date(t:number){return new Date(t).toISOString().slice(0,16).replace('T',' ');}
  readonly capture=():DocumentInput=>({kind:'Simulation',title:'Comparatif de transferts',summary:this.studies.flights().length+' scénarios',
    method:'Demi-ellipse képlérienne, paramètres et dates inclus',limits:'Aucune solution de vol opérationnelle.',
    citations:[{name:'JPL · constantes',url:'https://ssd.jpl.nasa.gov/astro_par.html'}],data:this.studies.flights()});
}

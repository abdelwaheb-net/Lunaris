import { MissionStudies } from './studies';
import { StudiesComponent } from './studies.component';
import { Component, computed, inject, signal } from '@angular/core';
import { dayMs } from '../../core/config';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { OrbitalTransferEngine, destinations } from './transfer';
import { TrajectoryComponent } from './trajectory.component';

interface Scenario {from:number;to:number;after:string;window:number;start:number;duration:number;deltaV:number}
@Component({
  imports:[TrajectoryComponent,StudiesComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Simulation pédagogique · transfert de Hohmann</p><h1>Mission Designer</h1></header>
      <section class="panel grid">
        <label>Départ<select #a (change)="from.set(+a.value)">
          @for(p of planets;track p.id;let i=$index){<option [value]="i" [selected]="i===from()">{{ p.name }}</option>}</select></label>
        <label>Destination<select #b (change)="to.set(+b.value)">
          @for(p of planets;track p.id;let i=$index){<option [value]="i" [selected]="i===to()">{{ p.name }}</option>}</select></label>
        <label>Recherche à partir du (UTC)<input #date type="date" min="1800-01-01" max="2050-12-31" [value]="after()" (change)="after.set(date.value)"></label>
      </section>
      @if(model();as m){
        <div class="split">
          <article class="panel stack">
            <app-trajectory [model]="m" [fraction]="progress()/100"/>
            <label>Jour {{ (progress()*m.duration/100).toFixed(1) }} · {{ progress() }} %
              <input type="range" #playhead min="0" max="100" step=".5" [value]="progress()" (input)="progress.set(+playhead.value)"></label>
          </article>
          <article class="panel stack">
            <h2>Alignements idéaux · UTC</h2>
            <p>Phase cible {{ (m.phase*180/pi).toFixed(1) }}° · période synodique {{ m.synodic.toFixed(1) }} j</p>
            <div class="row">@for(t of m.launches;track t;let i=$index){
              <button [attr.aria-pressed]="window()===i" (click)="window.set(i)">{{ utc(t) }}</button>
            }</div>
            <div class="metric">{{ m.duration.toFixed(1) }} j</div>
            <small>{{ m.trace.method }} · {{ m.trace.precision }} · {{ m.trace.uncertainty }}</small>
            <p>C₃ estimé au départ · {{ m.c3.toFixed(2) }} km²/s²</p>
            <p>Δv héliocentrique idéal · {{ m.deltaV.toFixed(2) }} km/s</p>
            <div class="rule row between"><span>Départ</span><b>{{ utc(m.launches[window()]) }}</b></div>
            <div class="rule row between"><span>En vol</span><b>{{ utc(m.launches[window()]+progress()*m.duration*day/100) }}</b></div>
            <div class="rule row between"><span>Arrivée</span><b>{{ utc(m.launches[window()]+m.duration*day) }}</b></div>
            <button class="primary" (click)="save()">Ajouter à la comparaison</button>
          </article>
        </div>
      } @else {<p>Choisissez deux planètes distinctes et une date de référence entre 1800 et 2050.</p>}
      @if(scenarios().length){
        <section class="panel table"><h2>Comparaison · quatre derniers scénarios</h2>
          <table><thead><tr><th>Parcours</th><th>Départ UTC</th><th>Jours</th><th>Δv (km/s)</th></tr></thead>
            <tbody>@for(s of scenarios();track s){<tr><td><button (click)="restore(s)">{{ planets[s.from].name }} → {{ planets[s.to].name }}</button></td>
              <td>{{ utc(s.start) }}</td><td>{{ s.duration.toFixed(1) }}</td><td>{{ s.deltaV.toFixed(2) }}</td></tr>}</tbody></table>
        </section>
      }
      <app-studies [after]="after()"/>
      <article class="panel"><h2>Hypothèses et portée</h2>
        <p>Deux corps, orbites circulaires coplanaires, impulsions instantanées aux apsides. Longitudes initiales issues d’Astronomy Engine,
          rayons moyens J2000, puis mouvements uniformes. Le temps de vol vaut la moitié de la période de l’ellipse.
          Chaque fenêtre est réduite à un instant théorique.</p>
        <small>Aucune gravité planétaire, extraction, capture réelle ou correction de trajectoire. Erreur de date non bornée, surtout à long terme.
          Inadapté à la navigation spatiale. <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" target="_blank" rel="noopener">JPL · axes ↗</a>
          · <a href="https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/" target="_blank" rel="noopener">NASA · transfert ↗</a></small>
      </article>
    </main>`
})
export class DesignerComponent{
  private readonly studies=inject(MissionStudies);
  readonly planets=destinations;
  readonly from=signal(2);
  readonly to=signal(3);
  readonly day=dayMs;
  readonly pi=Math.PI;
  readonly progress=signal(30);
  readonly window=signal(0);
  readonly scenarios=signal<Scenario[]>([]);
  readonly after=signal(this.utc(inject(AstronomicalTimeService).now()));
  private readonly engine=inject(OrbitalTransferEngine);
  readonly model=computed(()=>{
    const d=this.after();
    if(!d||d<'1800-01-01'||d>'2050-12-31')return null;
    return this.engine.calculate(this.planets[this.from()],this.planets[this.to()],Date.parse(d+'T00:00:00Z'));
  });
  utc(t:number){return new Date(t).toISOString().slice(0,10);}
  save(){
    const m=this.model();
    if(m)this.studies.add({name:m.from.name+' → '+m.to.name,departure:m.launches[this.window()],days:m.duration,
      delta:m.departureDelta,c3:m.c3,basis:'Hohmann circulaire · référence '+this.after()+' · Δv total '+m.deltaV+' km/s',
      created:Date.now(),source:'https://ssd.jpl.nasa.gov/planets/approx_pos.html'});
    if(m)this.scenarios.update(list=>[{from:this.from(),to:this.to(),window:this.window(),after:this.after(),
      start:m.launches[this.window()],duration:m.duration,deltaV:m.deltaV},...list].slice(0,4));
  }
  restore(s:Scenario){this.from.set(s.from);this.to.set(s.to);this.after.set(s.after);this.window.set(s.window);}
}

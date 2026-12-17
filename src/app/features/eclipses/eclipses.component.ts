import { Component, computed, inject, signal } from '@angular/core';
import { EclipseCalculationsService, Eclipse } from '../../core/eclipse-calculations.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { EarthMapComponent } from '../../shared/earth-map.component';
import { EclipseViewService } from './eclipses.service';

@Component({
  providers:[EclipseViewService], imports:[EarthMapComponent],
  template:`
    <main class="module stack">
      <div><p class="kicker">{{ time.place().city }} · Heures locales</p><h1>Centre des éclipses</h1>
        <p>Sélection locale des prochaines éclipses solaires et calendrier lunaire mondial.</p></div>
      <div class="row">
        @for (kind of ['Toutes','Solaires','Lunaires','Visibles'];track kind){
          <button [attr.aria-pressed]="filter()===$index" (click)="filter.set($index);choose(null)">{{ kind }}</button>
        }
      </div>
      @if (selected();as event) {
        <div class="split">
          <article class="panel">
            <h2>{{ event.title }}</h2>
            <p>Maximum {{ event.solar?'local':'mondial' }} · {{ time.format(event.peak,'stamp') }}</p>
            <span class="tag">{{ event.start>time.now() ? 'Début dans '+time.countdown(event.start) : 'En cours' }}</span>
            @if (event.firstVisible !== null) {
              <p>Première visibilité géométrique locale · {{ time.format(event.firstVisible,'stamp') }}</p>
            }
            @for (p of event.phases; track p.name) {
              <div class="rule"><b>{{ p.name }}</b> · {{ ((p.end-p.start)/60000).toFixed(0) }} min
              <p>{{ time.format(p.start,'stamp') }} – {{ time.format(p.end,'stamp') }}</p></div>
            }
            <small>{{ event.visible?'Au moins une partie du phénomène se produit au-dessus de l’horizon théorique.':'Astre sous l’horizon pendant le phénomène.' }}
              Les durées incluent les phases sous l’horizon.</small>
          </article>
          <article class="panel">
            <h2>Simulation · {{ time.format(instant(),'hour') }}</h2>
            @let shape=diagram();
            <svg viewBox="-155 -115 310 230" class="chart" aria-label="Projection géométrique des disques">
              @if (!event.solar) {<circle r="72" fill="#785d77" opacity=".4"/>}
              <circle [attr.r]="shape.primary" [attr.fill]="event.solar?'#ffca62':'#6b3747'"/>
              <circle [attr.cx]="shape.x" [attr.cy]="shape.y" [attr.r]="shape.r" [attr.fill]="event.solar?'#111935':'#e5edff'" [attr.opacity]="event.solar?1:.62" stroke="#8996b6"/>
            </svg>
            <input type="range" #cursor min="0" max="1000" [value]="progress()" aria-label="Progression de l’éclipse" (input)="progress.set(cursor.valueAsNumber)"/>
            <div class="row between"><button (click)="progress.set(500)">Maximum</button>
              <small>{{ shape.above?'Au-dessus de l’horizon':'Sous l’horizon local' }}</small></div>
            <small>{{ event.solar?'La Lune devant le Soleil depuis le site.':'La Lune traverse la pénombre et l’ombre terrestres, vues du centre de la Terre.' }} Schéma approché.</small>
          </article>
        </div>
        <h2>Visibilité au maximum · {{ time.format(event.peak,'stamp') }}</h2>
        <app-earth-map [points]="coverage()"/>
        <small>Points espacés de 5° · repère rose pour votre site. Estimation géométrique ponctuelle, sans réfraction ni relief. La carte ne délimite pas une bande de totalité.</small>
      } @else {<p>{{ unavailable() ? 'Calcul du calendrier indisponible pour ce site.' : 'Aucun événement pour ce filtre.' }}</p>}
      <div class="grid">
        @for (e of list();track e.peak) {
          <button [attr.aria-pressed]="e===selected()" (click)="choose(e)">{{ e.title }}<br>{{ time.format(e.peak,'stamp') }}
            <br><small>{{ e.visible?'Visibilité locale possible':'Sous l’horizon' }}</small></button>
        }
      </div>
      <a href="https://science.nasa.gov/eclipses/safety/" target="_blank" rel="noopener">Sécurité de l’observation solaire · NASA ↗</a>
    </main>`,
  styles:['input{width:100%} .chart{max-height:215px;overflow:hidden!important}']
})
export class EclipsesComponent {
  readonly time=inject(AstronomicalTimeService);
  private readonly engine=inject(EclipseCalculationsService);
  readonly unavailable=this.engine.unavailable;
  private readonly view=inject(EclipseViewService);
  readonly filter=signal(0);
  readonly peak=signal<number|null>(null);
  readonly progress=signal(500);
  readonly list=computed(()=>this.engine.upcoming().filter(e=>[true,e.solar,!e.solar,e.visible][this.filter()]));
  readonly selected=computed(()=>this.list().find(e=>e.peak===this.peak()) ?? this.list()[0]);
  readonly instant=computed(()=>{
    const e=this.selected(), q=this.progress()/500;
    return Math.round(q<=1?e.start+q*(e.peak-e.start):e.peak+(q-1)*(e.end-e.peak));
  });
  readonly diagram=computed(()=>this.view.diagram(this.selected(),this.instant(),this.time.place()));
  readonly coverage=computed(()=>this.view.coverage(this.selected(),this.time.place()));
  choose(event:Eclipse|null){this.peak.set(event?.peak ?? null);this.progress.set(500);}
}

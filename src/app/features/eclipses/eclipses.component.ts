import { Component, computed, inject, signal } from '@angular/core';
import { EclipseCalculationsService, Eclipse } from '../../core/eclipse-calculations.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { EarthMapComponent } from '../../shared/earth-map.component';
import { EclipseDiagramComponent } from './eclipse-diagram.component';
import { EclipseViewService } from './eclipses.service';

@Component({
  providers:[EclipseViewService], imports:[EarthMapComponent,EclipseDiagramComponent],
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
          <app-eclipse-diagram [phenomenon]="event"/>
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
    </main>`
})
export class EclipsesComponent {
  readonly time=inject(AstronomicalTimeService);
  private readonly engine=inject(EclipseCalculationsService);
  readonly unavailable=this.engine.unavailable;
  private readonly view=inject(EclipseViewService);
  readonly filter=signal(0);
  readonly peak=signal<number|null>(null);
  readonly list=computed(()=>this.engine.upcoming().filter(e=>[true,e.solar,!e.solar,e.visible][this.filter()]));
  readonly selected=computed(()=>this.list().find(e=>e.peak===this.peak()) ?? this.list()[0]);
  readonly coverage=computed(()=>this.view.coverage(this.selected(),this.time.place()));
  choose(event:Eclipse|null){this.peak.set(event?.peak ?? null);}
}

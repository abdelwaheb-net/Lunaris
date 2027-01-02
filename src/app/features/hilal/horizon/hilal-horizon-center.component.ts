import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HilalHorizonService } from './hilal-horizon.service';
import { ObservationSiteAnalyzerComponent } from './observation-site-analyzer.component';
import { BestObservationLocationComponent } from './best-observation-location.component';
import { HorizonSummaryComponent } from './horizon-summary.component';
import { HorizonProfileViewComponent } from './horizon-profile-view.component';
import { HorizonSimulatorComponent } from './horizon-simulator.component';
import { TerrainAnalysisComponent } from './terrain-analysis.component';
import { Terrain3dViewComponent } from './terrain-3d-view.component';
import { ArtificialObstaclesComponent } from './artificial-obstacles.component';

@Component({
  imports:[RouterLink,ObservationSiteAnalyzerComponent,BestObservationLocationComponent,HorizonSummaryComponent,
    HorizonProfileViewComponent,HorizonSimulatorComponent,TerrainAnalysisComponent,Terrain3dViewComponent,ArtificialObstaclesComponent],
  styleUrl:'./horizon.css',
  template:`
    <main class="module stack">
      <header class="hero stack">
        <p class="kicker" dir="ltr">Lunaris 15.0 · Hilal Horizon</p>
        <h1>{{l('Hilal Horizon Center')}}</h1>
        <nav class="row">
          <a routerLink="/hilal">{{l('Hilal forecast')}}</a>
          <a routerLink="/hilal/camera">Hilal Camera ↗</a>
          <a routerLink="/hilal/studio" fragment="ground">Hilal Studio</a>
          <a routerLink="/hilal/carte">{{l('Hilal world map')}}</a>
          <a routerLink="/hilal/simulateur">{{l('Hilal simulator')}}</a>
          <a routerLink="/hilal/assistant">{{l('Observation assistant')}}</a>
          <a routerLink="/hilal/intelligence">{{l('Hilal Intelligence Center')}}</a>
        </nav>
      </header>
      <app-observation-site-analyzer/>
      <app-horizon-simulator/>
      <nav class="row tabs" [attr.aria-label]="l('Hilal Horizon Center')">
        @for(item of modes;track item){
          <button (click)="mode.set(item)" [attr.aria-pressed]="mode()===item">{{l(item)}}{{item==='Terrain'?' 3D':''}}</button>
        }
      </nav>
      @switch(mode()){
        @case('Terrain'){@defer(on immediate){<app-terrain-3d-view/>}@placeholder{<small>{{ui.loading}}</small>}@error{<small>3D · {{ui.missing}}</small>}}
        @case('Obstacles'){<app-artificial-obstacles/>}
        @case('City comparison'){<app-best-observation-location/>}
      }
      <app-horizon-profile-view/>
      <app-terrain-analysis/>
      <section class="panel stack">
        <div class="row between">
          <h2>{{ui.model}} · {{h.model()}}</h2>
          <strong>{{h.rating(h.result().rating)}}</strong>
        </div>
        <p>{{h.explanation(h.model())}}</p>
        <small>{{l('Clear horizon and clear sky required.')}} {{l('A prediction does not confirm a sighting. Only the relevant authorities officially announce the start of a month.')}}</small>
      </section>
      <app-horizon-summary [inside]="true"/>
    </main>`
})
export class HilalHorizonCenterComponent {
  readonly db=inject(HilalHorizonService);readonly h=this.db.h;readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly modes=['Horizon profile','Terrain','Obstacles','City comparison'];
  private readonly fragment=inject(ActivatedRoute).snapshot.fragment;
  readonly mode=signal(this.fragment==='terrain'?'Terrain':this.fragment==='cities'?'City comparison':this.modes[0]);
}

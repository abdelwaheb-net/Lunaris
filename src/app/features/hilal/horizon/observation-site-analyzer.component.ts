import { Component, inject } from '@angular/core';
import { SiteControlsComponent } from '../site-controls.component';
import { ObservationSiteService } from './observation-site.service';

@Component({
  selector:'app-observation-site-analyzer',imports:[SiteControlsComponent],styleUrl:'./horizon.css',
  template:`
    @let p=db.profile();
    <section class="panel stack">
      <div class="row between">
        <h2><bdi>{{p.site.city}}</bdi> · {{p.site.country}}</h2>
        <button (click)="sites.cities.add(p.site)" [disabled]="sites.cities.pinned()||sites.cities.selection().length>=24">＋ {{l('Pin site')}}</button>
      </div>
      <app-hilal-site [manual]="true"/>
      <div class="row controls">
        <label>{{l('Eye height')}} (m)
          <input #eye type="number" dir="ltr" min="0" max="500" step="any" [value]="p.eye" (change)="db.eye(eye.valueAsNumber);eye.value=''+db.profiles.eye()">
        </label>
        <label>{{l('Distance')}} · DEM
          <select #radius (change)="db.range(+radius.value)" [disabled]="!!db.dem.active()">
            @for(r of [4,12,32];track r){<option [selected]="db.dem.range()===r" [value]="r">{{r}} km</option>}
          </select>
        </label>
        <button class="primary" (click)="db.load()" [disabled]="!!db.dem.active()">⛰ {{l(p.scan?'Refresh':'Load terrain')}}</button>
        @if(db.dem.active()){<button (click)="db.dem.cancel()">× {{l('Cancel')}}</button>}
        @if(db.status();as state){
          <span role="status">{{state.phase==='loading'?ui.loading:ui.missing}} · DEM {{state.done}} / {{state.total}}</span>
        }
      </div>
      <small>{{l('Terrain privacy')}}</small>
      <div class="stats">
        <div>{{l('Calculation height')}}<b>{{ui.number(p.site.elevation??0,1,' m')}}</b></div>
        <div>DEM · {{l('Elevation')}}<b>{{ui.number(p.scan?.origin,1,' m')}}</b>
          @if(p.scan?.origin!=null&&p.site.elevation!==p.scan?.origin){<button (click)="db.adopt()">{{l('Apply')}} · DEM</button>}
        </div>
        <div>{{l('Local horizon')}} · {{l('Elevation')}}<b>{{ui.number(p.observer,1,' m')}}</b></div>
        <div>{{l('Coverage')}}<b>{{p.coverage}} / 360°</b></div>
      </div>
    </section>`
})
export class ObservationSiteAnalyzerComponent {
  readonly sites=inject(ObservationSiteService);
  readonly db=this.sites.horizon; readonly ui=this.db.ui; readonly l=this.ui.label;
}

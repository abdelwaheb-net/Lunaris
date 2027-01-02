import { Component, computed, inject } from '@angular/core';
import { recipes } from './exposure-simulation.service';
import { RouterLink } from '@angular/router';
import { HilalCameraService } from './hilal-camera.service';
import { HilalIntelligenceService } from '../intelligence/hilal-intelligence.service';
import { HorizonSummaryComponent } from '../horizon/horizon-summary.component';
import { SiteControlsComponent } from '../site-controls.component';

@Component({
  selector:'app-photography-planner',imports:[RouterLink,HorizonSummaryComponent,SiteControlsComponent],styleUrl:'./camera.css',
  template:`
    @let e=h.forecast();
    <div class="tray">
      <div class="row spread">
        <h2>{{l('Plan my evening')}} · <bdi>{{h.site().city}}</bdi></h2>
        <a routerLink="/hilal/carte">{{l('Hilal world map')}} ↗</a>
      </div>
      <app-hilal-site [manual]="true"/>
      <div class="fields">
        <label>{{ui.model}}<select #model (change)="h.select(model.value)">
          @for(m of h.models;track m){<option [selected]="h.model()===m">{{m}}</option>}
        </select></label>
        <div class="band">
          <strong>{{intelligence.comparison.result(e,h.model())}}</strong>
          <small>{{h.reason()||h.explanation(h.model())}}</small>
        </div>
      </div>
      <div class="facts">
        <div>{{ui.sunset}}<b>{{h.time.format(e.sunset,'stamp')}}</b></div>
        <div>{{ui.moonset}}<b>{{h.time.format(e.moonset,'stamp')}}</b></div>
        <div>{{l('Observing window')}}
          @if(cam.planner.window();as win){<b>{{h.time.format(win.start,'stamp')}} – {{h.time.format(win.end,'stamp')}}</b>}
          @else{<b>{{ui.missing}}</b>}
        </div>
        @if(cam.shot();as a){
          <div>{{l('Shutter speed')}} · ≤ 1 px<b>{{ui.number(a.effect.limit,5,' s')}}</b></div>
        }
      </div>
      <div class="row">
        <button (click)="cam.preset(suggestion())">{{l('Apply')}} · {{l(recipes[suggestion()].label)}}</button>
        @if(shutter();as secs){<button (click)="cam.configs.exposure({seconds:secs})">{{l('Apply')}} · 1/{{ui.number(1/secs,0)}} s</button>}
        <a routerLink="/hilal/horizon">{{l('Hilal Horizon Center')}} ↗</a>
        <a routerLink="/hilal/intelligence">{{l('Hilal Intelligence Center')}} ↗</a>
      </div>
      <small>{{l('Tripod note')}} {{l('No camera prediction')}}</small>
      <app-horizon-summary/>
    </div>`
})
export class PhotographyPlannerComponent{
  readonly cam=inject(HilalCameraService);readonly h=this.cam.h;readonly ui=this.cam.ui;readonly l=this.cam.l;
  readonly intelligence=inject(HilalIntelligenceService);
  readonly recipes=recipes;
  readonly suggestion=computed(()=>{
    const a=this.cam.shot();
    if(!a)return 2;
    if(a.s.lens.type===6)return 4;
    if(a.f.fraction<.02)return 1;
    if(a.optics.equivalent>500)return 3;
    return a.f.solarAltitude>-12?2:0;
  });
  readonly shutter=computed(()=>{
    const limit=this.cam.shot()?.effect.limit;
    return limit&&limit>=1/64000?1/Math.max(1,Math.ceil(1/limit)):null;
  });
}

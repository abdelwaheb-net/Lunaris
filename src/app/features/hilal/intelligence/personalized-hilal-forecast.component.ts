import { HorizonSummaryComponent } from '../horizon/horizon-summary.component';
import { Component, computed, inject, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { lunarFrame } from '../simulation';
import { PhaseDiscComponent } from '../lunar-view.component';
import { GlobalCityComparisonService } from './global-city-comparison.service';
import { ScientificReportService } from './scientific-report.service';
import { ExplainMyHilalComponent } from './explain-my-hilal.component';
import { VisibilityModelComparisonComponent } from './visibility-model-comparison.component';
import { HilalWeatherComponent } from '../weather.component';

@Component({
  selector:'app-personalized-hilal-forecast',
  imports:[HorizonSummaryComponent,RouterLink,PhaseDiscComponent,ExplainMyHilalComponent,VisibilityModelComparisonComponent,HilalWeatherComponent],
  styleUrl:'./intelligence.css',
  template:`
  @let f=report.forecast.card();
  @let a=engine.assessment();
  @let e=f.evening;
  <div class="stack">
    <section class="hero">
      <div class="hero-copy">
        <p class="kicker">{{l('Astronomical forecast')}} · <bdi>{{f.model}}</bdi> · {{l(report.forecast.modes[f.mode])}}</p>
        <h2 [attr.data-zone]="h.zone(h.result().rating)">{{engine.comparison.result(e,f.model)}}</h2>
        <p>{{h.explanation(f.model,e)}}</p>
        <div class="row"><button (click)="compare.emit()">{{l('Confidence indicator')}} · {{l(a.confidence)}}</button>
          <a class="btn" routerLink="/hilal/studio" [fragment]="report.forecast.studio()">Hilal Studio ↗</a></div>
        <small>{{l('Models available')}} · {{a.compared}} / 3 (Yallop · Odeh · SAAO) · {{l('Agreement is not a probability.')}} · {{l('Weather excluded')}}</small>
      </div>
      @if(frame();as face){
        <figure><app-phase-disc [frame]="face"/>
          <figcaption>{{l('Illustration')}} · {{ui.sunset}} · {{ui.number(face.fraction*100,2,' %')}}</figcaption>
        </figure>
      }
      <div class="moments">
        <div><small>{{ui.sunset}}</small><strong>{{engine.clock(f,e.sunset)}}</strong></div>
        <div><small>{{l('Suggested time')}}</small><strong>{{engine.clock(f,e.best?.time)}}</strong></div>
        <div><small>{{ui.moonset}}</small><strong>{{engine.clock(f,e.moonset)}}</strong></div>
      </div>
    </section>
    <section class="metrics13">
      @for(key of report.series;track key){
        <div><small>{{l(key)}}</small><strong><bdi>{{report.value(f,key)}}</bdi></strong></div>
      }
    </section>
    <small>{{ui.sunset}} · {{l('Topocentric')}} · {{l('apparent')}} · W · {{l('IANA time zone')}} <bdi>{{f.site.timezone}}</bdi></small>
    <app-explain-my-hilal/>
    <app-horizon-summary/>
    <section class="panel stack">
      <div class="row between"><h2>{{l('Regional forecasts by city')}}</h2><button (click)="cities.emit()">{{l('City comparison')}} ↗</button></div>
      <small>{{l('Best among selected cities')}} · {{f.model}} · {{ui.date(e.date)}} · {{citiesDb.entries().length}} {{l('City')}}</small>
      <div class="row">@for(row of citiesDb.leaders();track $index){
        <button (click)="engine.use(row)">{{row.site.city}} · {{engine.comparison.result(row.evening,f.model)}}</button>
      }@empty{<small>{{l('No results')}}</small>}</div>
    </section>
    <app-visibility-model-comparison/>
    <app-hilal-weather [detailed]="true"/>
  </div>`
})
export class PersonalizedHilalForecastComponent{
  readonly cities=output<void>();readonly compare=output<void>();
  readonly report=inject(ScientificReportService);readonly engine=this.report.engine;
  readonly h=this.engine.h;readonly ui=this.h.ui;readonly l=this.ui.label;
  readonly citiesDb=inject(GlobalCityComparisonService);
  readonly frame=computed(()=>{const a=this.engine.current();return a.evening.sunset==null?null:lunarFrame(a.evening.sunset,a.site);});
}

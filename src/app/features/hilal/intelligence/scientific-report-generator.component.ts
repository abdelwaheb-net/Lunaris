import { SensorAnalysisComponent } from '../camera/sensor-analysis.component';
import { HorizonSummaryComponent } from '../horizon/horizon-summary.component';
import { Component, inject } from '@angular/core';
import { ScientificReportService } from './scientific-report.service';
import { ExplainMyHilalComponent } from './explain-my-hilal.component';
import { VisibilityModelComparisonComponent } from './visibility-model-comparison.component';

@Component({
  selector:'app-scientific-report-generator',imports:[SensorAnalysisComponent,HorizonSummaryComponent,ExplainMyHilalComponent,VisibilityModelComparisonComponent],
  styleUrl:'./intelligence.css',
  template:`
    @let r=report.report();
    @let a=r.a;
    <div class="row between screen"><button class="primary" (click)="report.print()">{{l('Print / PDF')}}</button>
      <small>{{l('Astronomical forecast')}} · {{l('Weather excluded')}}</small>
    </div>
    <article class="stack paper">
      <header class="panel stack">
        <p class="kicker" dir="ltr">Lunaris 15.0 · Hilal Camera · Astronomy Engine</p>
        <h2>{{l('Scientific report')}} · <bdi>{{a.site.city}} · {{a.site.country}}</bdi></h2>
        <p>{{ui.date(a.evening.date)}} · <bdi>{{r.coordinates}}</bdi> · <bdi>{{a.site.timezone}}</bdi></p>
        <small>{{l('Calculated')}} · <bdi>{{r.calculated}}</bdi> · <bdi>{{a.model}}</bdi> · {{l(report.forecast.modes[a.mode])}}</small>
        <strong>{{report.engine.comparison.result(a.evening,a.model)}}</strong>
        <small>{{l(report.disclaimer)}}</small>
        <div class="table"><table><thead><tr><th>{{l('Ephemerides')}}</th><th>{{l('Local time')}}</th><th>UTC</th></tr></thead>
          <tbody>@for(t of r.times;track $index){
            <tr><th scope="row">{{t.label}}</th><td><bdi>{{t.local}}</bdi></td><td><bdi dir="ltr">{{t.utc}}</bdi></td></tr>
          }</tbody>
        </table></div>
        <b>{{ui.sunset}} · {{l('Topocentric')}} · {{l('apparent')}}</b>
        <div class="row">@for(k of report.series;track k){<span>{{l(k)}} · <bdi>{{report.value(a,k)}}</bdi></span>}</div>
        <small>{{l('Clear horizon and clear sky required.')}} {{l('Weather excluded')}}</small>
      </header>
      <app-explain-my-hilal [full]="true"/>
      <app-horizon-summary [report]="true"/>
      <app-sensor-analysis [report]="true"/>
      <app-visibility-model-comparison [printable]="true"/>
      <p>{{l('Astronomical forecast')}} · {{l(report.disclaimer)}}</p>
    </article>`
})
export class ScientificReportGeneratorComponent{
  readonly report=inject(ScientificReportService);
  readonly ui=this.report.ui;readonly l=this.ui.label;
}

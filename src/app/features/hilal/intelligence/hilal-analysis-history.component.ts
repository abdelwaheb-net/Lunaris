import { Component, computed, inject, output, signal } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { HilalAnalysisHistoryService } from './hilal-analysis-history.service';
import { measure, Metric, ScientificReportService } from './scientific-report.service';

@Component({
  selector:'app-hilal-analysis-history',styleUrl:'./intelligence.css',
  template:`
    @let a=db.forecast.card();
    <div class="stack">
      <section class="panel stack">
        <div class="row between">
          <h2>{{l('Five evenings')}} · {{a.site.city}}</h2>
          <label>{{l('Ephemerides')}}<select #key (change)="change(key.value)">
            @for(k of report.series;track k){<option [value]="k">{{l(k)}}</option>}
          </select></label>
        </div>
        <small>{{l('Local date')}} · {{ui.sunset}} · <bdi>{{a.site.timezone}}</bdi></small>
        <div class="chart">
          @for(pt of plot();track pt.date){
            <button (click)="db.alternate(pt.date)" [attr.aria-pressed]="pt.date===db.reference()?.evening?.date">
              <bdi>{{pt.label}}</bdi>
              <span class="scale"><i class="axis" [style.bottom.%]="pt.zero"></i>
                @if(pt.height!=null){<i class="bar" [style.height.%]="pt.height" [style.bottom.%]="pt.base"></i>}
              </span>
              <bdi>{{ui.date(pt.date,{month:'short',day:'numeric'})}}</bdi>
            </button>
          }
        </div>
        <div class="row between">
          <b>A · {{ui.date(a.evening.date)}} · {{a.site.city}} · {{a.model}}</b>
          <label>B · {{l('Local date')}}<input #date type="date" min="1900-01-01" max="2100-12-31"
            [value]="db.reference()?.evening?.date??''" (change)="db.alternate(date.value)"></label>
        </div>
        @if(db.reference();as b){
          <div class="table"><table>
            <thead><tr><th>{{l('Ephemerides')}}</th>
              @for(item of [a,b];track $index){
                <th>{{ $first?'A':'B' }} · {{item.site.city}} · {{ui.date(item.evening.date)}}<small>{{item.site.timezone}}</small></th>
              }
            </tr></thead>
            <tbody>
              <tr><th>{{ui.sunset}}</th><td>{{engine.clock(a,a.evening.sunset)}}</td><td>{{engine.clock(b,b.evening.sunset)}}</td></tr>
              <tr><th>{{ui.moonset}}</th><td>{{engine.clock(a,a.evening.moonset)}}</td><td>{{engine.clock(b,b.evening.moonset)}}</td></tr>
              @for(k of report.series;track k){
                <tr><th>{{l(k)}}</th><td><bdi>{{report.value(a,k)}}</bdi></td><td><bdi>{{report.value(b,k)}}</bdi></td></tr>
              }
              @for(m of engine.h.models;track m){
                <tr><th>{{m}}</th><td>{{engine.comparison.result(a.evening,m)}}</td><td>{{engine.comparison.result(b.evening,m)}}</td></tr>
              }
            </tbody>
          </table></div>
          <div class="row">
            <button (click)="db.forecast.restore(b);open.emit()">{{l('Apply')}} · B</button>
            <button (click)="db.reference.set(null)">{{l('Close')}}</button>
          </div>
        }
      </section>
      <section class="panel stack">
        <h2>{{l('Analysis history')}}</h2>
        <small>{{l('Session history. Stars are saved on this device.')}} · {{db.favorites().length}} / 48</small>
        <small>{{l(report.disclaimer)}}</small>
        @for(item of db.list();track db.key(item)){
          <div class="rule row between">
            <div>
              <b>{{item.site.city}} · {{ui.date(item.evening.date)}} · {{item.model}}</b>
              <p>{{engine.comparison.result(item.evening,item.model)}} · {{l(db.forecast.modes[item.mode])}} · {{item.site.timezone}}</p>
              <small>{{l('Calculated')}} · {{engine.clock(item,item.evening.calculated,true)}} · {{report.coordinates(item)}}</small>
            </div>
            <div class="row">
              <button [disabled]="!db.saved(item)&&db.favorites().length>=48" [attr.aria-label]="l('Favorites')" [attr.aria-pressed]="db.saved(item)" (click)="db.toggle(item)">{{db.saved(item)?'★':'☆'}}</button>
              <button (click)="db.reference.set(item)" [attr.aria-pressed]="db.reference()===item">{{l('Compare')}} · B</button>
              <button (click)="db.forecast.restore(item);open.emit()">{{l('Apply')}} ↗</button>
            </div>
          </div>
        }
      </section>
    </div>`
})
export class HilalAnalysisHistoryComponent{
  readonly db=inject(HilalAnalysisHistoryService);
  readonly engine=this.db.forecast.engine;readonly ui=this.engine.ui;readonly l=this.ui.label;
  readonly report=inject(ScientificReportService);readonly open=output<void>();
  readonly metric=signal<Metric>('Altitude');
  readonly days=computed(()=>{
    const a=this.engine.current(),date=Temporal.PlainDate.from(a.evening.date);
    return [-2,-1,0,1,2].map(days=>date.add({days}).toString())
      .filter(d=>d>='1900-01-01'&&d<='2100-12-31').map(d=>this.engine.analyze(a.site,d));
  });
  readonly plot=computed(()=>{
    const key=this.metric(),rows=this.days().map(r=>({date:r.evening.date,n:measure(r.evening,key)}));
    const list=rows.flatMap(r=>r.n==null?[]:[r.n]);
    const low=Math.min(0,...list),high=Math.max(0,...list),range=high-low||1;
    const zero=-low*100/range;
    return rows.map(r=>({date:r.date,label:this.report.fmt(r.n,key),zero,
      height:r.n==null?null:Math.abs(r.n)*100/range,base:(Math.min(0,r.n??0)-low)*100/range}));
  });
  change(key:string){const found=this.report.series.find(v=>v===key);if(found)this.metric.set(found);}
}

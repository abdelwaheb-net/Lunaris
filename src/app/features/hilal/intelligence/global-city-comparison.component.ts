import { ObservationSiteService } from '../horizon/observation-site.service';
import { Component, computed, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { City, validPlace } from '../../../core/location.service';
import { Remote } from '../../../core/remote';
import { GlobalCityComparisonService } from './global-city-comparison.service';
import { HilalForecastService } from './hilal-forecast.service';
import { ScientificReportService } from './scientific-report.service';

@Component({
  selector:'app-global-city-comparison',imports:[RouterLink],styleUrl:'./intelligence.css',
  template:`
  <section class="panel stack">
    <div class="row between">
      <h2>{{l('City comparison')}} · {{ui.date(db.h.date())}}</h2>
      <button class="primary" (click)="map.emit()">{{l('Hilal world map')}} ↗</button>
    </div>
    <form class="row controls" (submit)="$event.preventDefault();search()">
      <label>{{l('City')}}<input #q type="search" maxlength="120" [placeholder]="db.h.site().city" (input)="edit(q.value)"></label>
      <button [disabled]="query().length<2">{{l('Search')}}</button>
      <button type="button" [disabled]="db.pinned()||db.entries().length>=24" (click)="db.add(db.h.site())">＋ {{db.h.site().city}}</button>
      <label>{{l('Sort by')}}<select #order (change)="db.sort(order.value)">
        @for(k of db.criteria;track k){<option [value]="k" [selected]="db.order()===k">{{l(k)}}</option>}
      </select></label>
      <button type="button" [attr.aria-label]="l('Sort by')" (click)="db.reversed.set(!db.reversed())">{{db.reversed()?'↑':'↓'}}</button>
      <small>{{db.entries().length}} / 24</small>
    </form>
    @if(query().length>=2){
      <div class="row">@for(c of options();track $index){
        <button [disabled]="db.includes(c)||db.entries().length>=24" (click)="db.add(c)">＋ <bdi>{{c.label}}</bdi></button>
      }@empty{<small>{{remote.status()==='loading'?ui.loading:l('No results')}}</small>}</div>
    }
    @if(remote.status()==='error'){<small role="alert">GeoNames · {{ui.missing}}</small>}
    @if(db.temporary()){<small role="alert">{{l('Storage unavailable. New entries are temporary.')}}</small>}
    <small>{{l('Site privacy')}} · Natural Earth · <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noopener">GeoNames / Open-Meteo ↗</a></small>
    <div class="row">
      <b>{{l('Best among selected cities')}} · {{db.h.model()}}</b>
      @for(r of db.leaders();track $index){<span>{{r.site.city}} · {{r.site.country}}</span>}@empty{<span>—</span>}
    </div>
    <small>{{l('Local date')}} · {{ui.sunset}} · {{l('Topocentric')}} · {{l('apparent')}} · {{l('Weather excluded')}}</small>
    <div class="table" tabindex="0" role="region" [attr.aria-label]="l('City comparison')">
      <table class="cities">
        <thead><tr><th>{{l('City')}}</th><th>{{l('Visibility')}} · {{db.h.model()}}</th><th>{{ui.sunset}}</th><th>{{ui.moonset}}</th>
          <th>{{l('Local clearance')}} · {{ui.sunset}}</th>
          @for(k of report.series;track k){<th>{{l(k)}}</th>}
          @for(m of db.h.models;track m){<th>{{m}}</th>}
        </tr></thead>
        <tbody>@for(row of db.rows();track db.id(row.site)){
          @let p=row.site;@let e=row.evening;
          <tr>
            <th scope="row">
              <button (click)="db.engine.use(row);open.emit()">{{p.city}}</button>
              <small>{{p.country}} · <bdi>{{p.timezone}}</bdi></small>
              <div class="row"><a routerLink="/hilal/studio" [fragment]="forecast.studio()" (click)="db.engine.use(row)">Hilal Studio ↗</a>
              <button [attr.aria-label]="l('Remove')+' '+p.city" (click)="db.remove(p)">×</button></div>
            </th>
            <td><strong [attr.data-zone]="db.h.zone(e.results[db.h.model()].rating)">{{db.engine.comparison.result(e,db.h.model())}}</strong>
              <small>{{db.h.explanation(db.h.model(),e)}}</small></td>
            <td><bdi>{{db.engine.clock(row,e.sunset)}}</bdi></td><td><bdi>{{db.engine.clock(row,e.moonset)}}</bdi></td>
            <td><bdi>{{ui.angle(sites.sunsetBySite().get(db.id(p))?.clearance,2)}}</bdi>
              <small>{{l(sites.sunsetBySite().get(db.id(p))?.status??'Insufficient data')}}</small>
              <a routerLink="/hilal/horizon" (click)="db.engine.use(row)">{{l('Hilal Horizon Center')}} ↗</a></td>
            @for(k of report.series;track k){<td><bdi>{{report.value(row,k)}}</bdi></td>}
            @for(m of db.h.models;track m){<td [attr.data-zone]="db.h.zone(e.results[m].rating)">{{db.engine.comparison.result(e,m)}}</td>}
          </tr>
        }@empty{<tr><td colspan="15">{{l('No results')}}</td></tr>}</tbody>
      </table>
    </div>
  </section>`
})
export class GlobalCityComparisonComponent{
  readonly sites=inject(ObservationSiteService);
  readonly db=inject(GlobalCityComparisonService);readonly report=inject(ScientificReportService);
  readonly forecast=inject(HilalForecastService);readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly map=output<void>();readonly open=output<void>();
  readonly query=signal('');readonly remote=new Remote<City[]>();
  readonly options=computed(()=>{
    const q=this.query();
    if(q.length<2)return [];
    const all=[...(this.remote.data()??[]),...this.db.atlas.local(q)];
    return [...new Map(all.filter(validPlace).map(p=>[this.db.id(p),p] as const)).values()];
  });
  edit(value:string){this.remote.clear();this.query.set(value.trim());}
  search(){
    const q=this.query();if(q.length<2)return;
    void this.remote.load(s=>this.db.atlas.places.cities(q,s,this.ui.locale().slice(0,2)));
  }
}

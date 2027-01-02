import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Map as LeafletMap } from 'leaflet';
import { EarthMapComponent, MapPoint, Pair } from '../../../shared/earth-map.component';
import { ObservationSiteService } from './observation-site.service';
import { HorizonMapLayerComponent } from './horizon-map-layer.component';
import { TerrainSourceComponent } from './terrain-source.component';

@Component({
  selector:'app-best-observation-location',imports:[EarthMapComponent,HorizonMapLayerComponent,RouterLink,TerrainSourceComponent],
  styleUrl:'./horizon.css',
  template:`
    <section class="panel stack">
      <div class="row between">
        <h2>{{l('City comparison')}} · {{ui.date(db.h.date())}}</h2>
        <button (click)="cities.add(db.h.site())" [disabled]="cities.pinned()||cities.selection().length>=24">{{l('Pin site')}} · {{cities.selection().length}} / 24</button>
      </div>
      <div class="row">
        <button (click)="sites.suggested.set(false)" [attr.aria-pressed]="!sites.suggested()">{{ui.sunset}}</button>
        <button (click)="sites.suggested.set(true)" [attr.aria-pressed]="sites.suggested()">{{l('Suggested time')}}</button>
        <button (click)="world.set(!world())">{{l(world()?'Observing site':'World view')}}</button>
        <a routerLink="/hilal/intelligence" fragment="cities">{{l('City comparison')}} ↗</a>
      </div>
      <app-earth-map [cells]="[]" [focus]="focus()" [zoom]="world()?1:zoom()" [points]="points()" (pick)="select($event)" (ready)="map.set($event)"/>
      <app-horizon-map-layer [map]="map()"/>
      <div class="row">
        <bdi>{{db.h.site().city}} · {{ui.angle(db.h.site().latitude,4)}} · {{ui.angle(db.h.site().longitude,4)}}</bdi>
        <button (click)="db.load()" [disabled]="!!db.dem.active()">{{l(db.profile().scan?'Refresh':'Load terrain')}} · {{db.dem.range()}} km</button>
        @if(db.status();as state){<small role="status">{{state.phase==='loading'?ui.loading:ui.missing}} · {{state.done}} / {{state.total}}</small>}
      </div>
      @if(error()){<small role="alert">{{ui.missing}}</small>}
      <app-terrain-source [scan]="db.profile().scan"/>
      <p>{{l('Ranking rule')}} · {{db.h.model()}}</p>
      @if(sites.leader();as leader){
        <strong>{{l('Local clearance')}} · {{leader.entry.site.city}} · {{ui.angle(leader.margin,2)}}</strong>
      }@else{<small>{{l('Insufficient data')}}</small>}
      <small>{{l('Local effect only')}} {{l('Sampling limits')}}</small>
      <div class="table" tabindex="0" role="region" [attr.aria-label]="l('City comparison')">
        <table><thead><tr>
          <th>{{ui.location}}</th><th>{{l('Local time')}}</th><th>{{l('Visibility')}}</th>
          <th>Az ☾ / h ☾</th><th>{{l('Terrain')}}</th><th>{{l('Obstacles')}}</th>
          <th>{{l('Local clearance')}}</th><th>{{l('Coverage')}} · DEM</th>
        </tr></thead>
        <tbody>@for(row of sites.rows();track cities.id(row.entry.site)){
          @let site=row.entry.site;
          <tr>
            <th><button (click)="cities.engine.use(row.entry,row.time??undefined);world.set(false)">{{site.city}}</button>
              <small>{{site.country}} · {{ui.number(row.p.ground,1,' m')}}</small>
              <button [attr.aria-label]="l('Remove')+' '+site.city" (click)="cities.remove(site)">×</button>
            </th>
            <td>{{cities.engine.clock(row.entry,row.time)}}<small>{{site.timezone}}</small></td>
            <td>{{cities.engine.comparison.result(row.entry.evening,db.h.model())}}</td>
            <td>{{ui.angle(row.view?.azimuth,2)}} / {{ui.angle(row.view?.altitude,2)}}</td>
            <td>{{ui.angle(row.view?.terrain,2)}}</td>
            <td>{{row.p.enabled?row.p.objects.length:'×'}} · {{ui.angle(row.view?.artificial,2)}}</td>
            <td>{{ui.angle(row.view?.clearance,2)}}<small>{{l(row.view?.status??'Insufficient data')}}</small></td>
            <td>{{row.p.coverage}} / 360
              @if(row.p.scan;as s){<small>Δx ≈ {{ui.number(s.pitch,1,' m')}} · {{db.stamp(s.date)}}</small>}
              <button [disabled]="!!db.dem.active()" (click)="db.dem.load(site,!!row.p.scan)">{{l(row.p.scan?'Refresh':'Load terrain')}}</button>
              @if(db.dem.state(site);as state){<small>{{state.phase==='loading'?ui.loading:ui.missing}}</small>}
            </td>
          </tr>
        }@empty{<tr><td colspan="8">{{l('No results')}}</td></tr>}</tbody></table>
      </div>
      <small>{{l('Terrain privacy')}} · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen / AWS ↗</a></small>
    </section>`
})
export class BestObservationLocationComponent{
  readonly sites=inject(ObservationSiteService);readonly cities=this.sites.cities;readonly db=this.sites.horizon;
  readonly ui=this.db.ui;readonly l=this.ui.label;readonly world=signal(false);
  readonly map=signal<LeafletMap|null>(null);readonly error=signal(false);
  readonly zoom=computed(()=>this.db.dem.range()===4?12:this.db.dem.range()===12?10:9);
  readonly focus=computed<Pair>(()=>this.world()?[18,0]:[this.db.h.site().latitude,this.db.h.site().longitude]);
  readonly points=computed<MapPoint[]>(()=>{
    const active=this.db.h.site();
    const points:MapPoint[]=this.sites.rows().map(r=>({
      coordinates:[r.p.site.latitude,r.p.site.longitude],name:r.p.site.city+' · Δh '+this.ui.angle(r.view?.clearance,2),
      color:r.margin==null?'#67738a':r.margin>0?'#057660':'#b54721',radius:7}));
    return [...points,{coordinates:[active.latitude,active.longitude],name:active.city,color:'#27295b',radius:5}];
  });
  select([lat,lon]:Pair){
    const active=this.db.h.site();
    if(active.latitude===lat&&active.longitude===lon){this.world.set(false);return;}
    const match=this.cities.selection().find(p=>p.latitude===lat&&p.longitude===lon);
    this.error.set(!(match?this.cities.atlas.select(match):this.cities.atlas.point(lat,lon)));
    if(!this.error())this.world.set(false);
  }
}

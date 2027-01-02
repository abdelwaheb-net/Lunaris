import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HilalHorizonService } from './hilal-horizon.service';
import { TerrainSourceComponent } from './terrain-source.component';

@Component({
  selector:'app-horizon-summary',imports:[RouterLink,TerrainSourceComponent],
  styleUrl:'./horizon.css',
  template:`
    @let p=db.profile();
    @let now=db.now();
    <section class="panel stack">
      <div class="row between">
        <h3>{{l('Local horizon')}}</h3>
        @if(!report()&&!inside()){<a routerLink="/hilal/horizon">{{l('Hilal Horizon Center')}} ↗</a>}
      </div>
      @if(report()||inside()||p.scan||p.objects.length){
        <small>{{l('Elevation')}} · <bdi>{{ui.number(p.ground,1,' m')}}</bdi> · {{l('Eye height')}} +{{p.eye}} m ·
          {{l('Obstacles')}} {{p.enabled?p.objects.length:'×'}} · {{l('Coverage')}} {{p.coverage}} / 360</small>
        <div class="table"><table>
          <thead><tr><th>{{l('Local time')}}</th><th>Az ☾</th><th>h ☾</th>
            <th>{{l('Terrain')}}</th><th>{{l('Obstacles')}}</th><th>{{l('Local clearance')}}</th></tr></thead>
          <tbody>
            @for(row of [db.sunset(),db.best(),now];track $index){
              @if(row){
                <tr><th>{{[ui.sunset,l('Suggested time'),l('Local time')][$index]}}
                  <small><bdi>{{db.h.time.format(row.time,'stamp')}}</bdi></small></th>
                  <td>{{ui.angle(row.moon.azimuth,2)}}</td><td>{{ui.angle(row.moon.altitude,2)}}</td>
                  <td>{{ui.angle(row.moon.terrain,2)}}</td><td>{{ui.angle(row.moon.artificial,2)}}</td>
                  <td><bdi>{{ui.angle(row.moon.clearance,2)}}</bdi><small>{{l(row.moon.status)}}</small></td>
                </tr>
              }
            }
          </tbody>
        </table></div>
        @if(inside()||report()){
          <div class="row">
            <span>{{l('Calculation height')}} · {{ui.number(p.site.elevation??0,1,' m')}}</span>
            <span>DEM · {{ui.number(p.scan?.origin,1,' m')}}</span>
            <span>{{l('Eye height')}} · {{ui.number(p.observer,1,' m')}} AMSL</span>
          </div>
          @if(now){
          <div class="row">
            <b>{{l('Moon')}} · Δh</b>
            <span>{{l('Theoretical horizon')}} · {{ui.angle(now.moon.altitude,2)}}</span>
            <span>{{l('Terrain')}} · {{ui.angle(now.moon.aboveTerrain,2)}}</span>
            <span>{{l('Obstacles')}} · {{ui.angle(now.moon.aboveObstacle,2)}}</span>
          </div>
          <div class="row">
            <b>{{l('Sun')}} · Δh</b>
            <span>Az {{ui.angle(now.sun.azimuth,2)}}</span>
            <span>{{l('Theoretical horizon')}} · {{ui.angle(now.sun.altitude,2)}}</span>
            <span>{{l('Terrain')}} · {{ui.angle(now.sun.aboveTerrain,2)}}</span>
            <span>{{l('Obstacles')}} · {{ui.angle(now.sun.aboveObstacle,2)}}</span>
            <span>{{l('Local clearance')}} · {{ui.angle(now.sun.clearance,2)}} · {{l(now.sun.status)}}</span>
          </div>
          <small dir="ltr">Δh = h☾ − max(hDEM, hobs) · h₀ = 0°</small>
          @if(now.moon.obstacle;as o){<small>{{o.name||l('Obstacles')}} · {{o.source||l('Manual')}} · {{o.date}} · {{ui.number(o.distance,1,' m')}}</small>}
          }
          @if(report()&&p.enabled&&p.objects.length){
            <h3>{{l('Obstacles')}} · {{p.objects.length}}</h3>
            @for(o of p.objects;track o.key){
              <div class="rule">
                <bdi>{{o.name||l('Obstacles')}} · Az {{ui.angle(o.azimuth,2)}} · {{l('Angular width')}} {{ui.angle(o.width,3)}}
                  · {{l('Distance')}} {{ui.number(o.distance,1,' m')}} · h {{ui.angle(o.angle,3)}}</bdi>
                @if(o.mode==='height'){
                  <small>{{l('Physical height')}} · {{ui.number(o.value,1,' m')}} · {{l('Base elevation')}} ·
                    {{o.base===null?l('Same ground if empty'):ui.number(o.base,1,' m')}}</small>
                }
                <small>{{o.source||l('Manual')}} · <bdi>{{o.date}}</bdi></small>
              </div>
            }
          }
          <app-terrain-source [scan]="p.scan" [printable]="report()"/>
        }@else if(p.scan){
          <small>DEM · <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener noreferrer">Mapzen / AWS ↗</a> · {{ui.number(p.scan.pitch,1,' m')}} · {{l('Sampling limits')}}</small>
        }
      }
      @if(!p.scan){<small>DEM · {{ui.missing}}</small>}
      <small>{{l('Local effect only')}} {{l('Uncertainty')}}</small>
    </section>`
})
export class HorizonSummaryComponent{
  readonly report=input(false);readonly inside=input(false);
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
}

import { Component, computed, inject } from '@angular/core';
import { HilalHorizonService } from './hilal-horizon.service';
import { tangent } from './geodesy';

@Component({
  selector:'app-terrain-analysis',styleUrl:'./horizon.css',
  template:`
    @let p=db.profile();
    @let ray=db.line().ray;
    <section class="panel stack">
      <div class="row between">
        <h2>{{l('Terrain section')}} · {{ui.angle(ray.azimuth,0)}}</h2>
        <button (click)="db.direction.set(null)">◎ {{l('Moon')}}</button>
      </div>
      @if(cut();as c){
        <div class="panorama" dir="ltr">
          <svg viewBox="0 0 960 264" role="img" [attr.aria-label]="l('Terrain section')">
            @for(t of c.ticks;track $index){
              <path [attr.d]="'M90 '+t.y+'H930'" stroke="#99b8df49"/>
              <text x="82" [attr.y]="t.y+5" text-anchor="end">{{ui.number(t.v,0,' m')}}</text>
            }
            <path [attr.d]="c.path" stroke="#79e0ce" fill="none" stroke-width="2"/>
            <path [attr.d]="'M90 '+c.eye+'H930'" stroke="#ccd7f8" stroke-dasharray="5 4"/>
            @for(sight of sights();track sight.body){
              <path [attr.d]="'M90 '+c.eye+'L'+sight.x+' '+sight.y" [attr.stroke]="sight.color" stroke-dasharray="9 3" stroke-width="2"/>
              <circle [attr.cx]="sight.x" [attr.cy]="sight.y" r="4" [attr.fill]="sight.color"/>
            }
            <circle cx="90" [attr.cy]="c.eye" r="4" fill="#eff5ff"/>
            @if(c.block;as peak){
              <path [attr.d]="'M90 '+c.eye+'L'+peak.x+' '+peak.y" stroke="#ffcb80" stroke-width="2"/>
              <circle [attr.cx]="peak.x" [attr.cy]="peak.y" r="5" fill="#ffcb80"/>
            }
            @for(t of [0,1,2,3,4];track t){
              <text [attr.x]="90+t*210" y="251" text-anchor="middle">{{ui.number(t*range()/4,1,' km')}}</text>
            }
          </svg>
        </div>
        <small>{{l('Terrain')}} · Δh (m) · {{l('Earth curvature')}} · {{l('Without refraction')}} · {{l('Not to scale')}}</small>
        @for(sight of sights();track sight.body){
          <small><span [style.color]="sight.color">┄ {{l(sight.body)}}</span> · {{l('Altitude')}} {{ui.angle(sight.altitude,2)}}
            · Δh ({{l('Terrain')}}) {{ui.angle(sight.aboveTerrain,2)}} · {{l(sight.status)}}</small>
        }
      }@else{<p>DEM · {{ui.missing}}</p>}
      @if(ray.peak;as peak){
        <div class="stats">
          <div>{{l('Azimuth')}}<b>{{ui.compass(peak.azimuth)}} · {{ui.angle(peak.azimuth,0)}}</b></div>
          <div>{{l('Distance')}}<b>{{ui.number(peak.distance,0,' m')}}</b></div>
          <div>{{l('Elevation')}}<b>{{ui.number(peak.elevation,1,' m')}}</b></div>
          <div>ΔH<b>{{ui.number(peak.elevation-(p.observer??0),1,' m')}}</b></div>
          <div>{{l('Altitude')}}<b>{{ui.angle(peak.angle,3)}}</b></div>
        </div>
      }
      @if(!ray.complete){<small class="warm">{{l('Insufficient data')}}</small>}
      <div class="row">
        @for(peak of [p.highest,p.lowest];track $index){
          @if(peak){<button (click)="db.aim(peak.azimuth)">{{l($first?'Highest ridge':'Lowest horizon')}} · {{peak.azimuth}}° / {{ui.angle(peak.angle,2)}}</button>}
        }
      </div>
      @if(p.openings.length){
        <div class="row">{{l('Lowest horizon')}}
          @for(r of p.openings;track r.azimuth){
            <button (click)="db.aim(r.azimuth)">{{ui.compass(r.azimuth)}} · {{r.azimuth}}° / {{ui.angle(db.profiles.line(p,r.azimuth).mask,2)}}</button>
          }
        </div>
      }
    </section>`
})
export class TerrainAnalysisComponent{
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly range=this.db.dem.range;
  private readonly bearing=computed(()=>this.db.line().ray);
  readonly cut=computed(()=>{
    const p=this.db.profile(),ray=this.bearing(),s=p.scan,eye=p.observer;
    if(!s||eye===null||!ray.peak)return null;
    const values=s.heights[ray.azimuth].map((h,i)=>tangent(s.distances[i],h,eye).up);
    const valid=Array.from(values).filter(Number.isFinite);
    const low=Math.min(-1,...valid),high=Math.max(1,...valid);
    const y=(v:number)=>218-190*(v-low)/(high-low),x=(d:number)=>90+d/s.radius*840;
    const ticks=Array.from({length:5},(_,i)=>{const v=low+i*(high-low)/4;return {v,y:y(v)};});
    let path='',pen='M';
    values.forEach((v,i)=>{
      if(!Number.isFinite(v)){pen='M';return;}
      path+=pen+x(s.distances[i])+' '+y(v);pen='L';
    });
    const d=ray.peak.distance;
    return {ticks,eye:y(0),path,low,high,y,x,radius:s.radius,block:{x:x(d),y:y(tangent(d,ray.peak.elevation,eye).up)}};
  });
  readonly sights=computed(()=>{
    const c=this.cut(),sky=this.db.now();
    if(!c||!sky)return [];
    const lines=[{body:'Moon',view:sky.moon,color:'#edf5ff'},{body:'Sun',view:sky.sun,color:'#ffce60'}];
    return lines.filter(({view})=>view.ray.azimuth===this.bearing().azimuth).map(({body,view,color})=>{
      const slope=Math.tan(view.altitude*Math.PI/180);
      const end=slope===0?c.radius:Math.min(c.radius,(slope>0?c.high:c.low)/slope);
      return {body,color,x:c.x(end),y:c.y(end*slope),altitude:view.altitude,aboveTerrain:view.aboveTerrain,status:view.status};
    });
  });
}

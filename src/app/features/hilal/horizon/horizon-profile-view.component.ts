import { Component, computed, inject } from '@angular/core';
import { HilalHorizonService } from './hilal-horizon.service';

@Component({
  selector:'app-horizon-profile-view',styleUrl:'./horizon.css',
  template:`
  @let g=graph();
  @let line=db.line();
  <section class="panel stack">
    <div class="row between">
      <h2>{{l('Horizon profile')}} · 360°</h2>
      <bdi>{{ui.compass(db.azimuth())}} · {{ui.angle(db.azimuth(),2)}} · {{l('Local horizon')}} {{ui.angle(line.mask,2)}}</bdi>
    </div>
    <div class="panorama" dir="ltr">
      <svg #chart viewBox="0 0 1000 292" role="img" [attr.aria-label]="l('Horizon profile')"
        (pointerdown)="point($event,chart.getBoundingClientRect())"
        (pointermove)="move($event,chart.getBoundingClientRect())">
        @for(tick of g.ticks;track $index){
          <line x1="52" x2="976" [attr.y1]="tick.y" [attr.y2]="tick.y" stroke="#6d8fb74f"/>
          <text x="45" [attr.y]="tick.y+5" text-anchor="end">{{ui.angle(tick.v,1)}}</text>
        }
        @for(a of axes;track a){
          <path [attr.d]="'M'+x(a)+' 18V251'" stroke="#8ab2dc38"/>
          <text [attr.x]="x(a)" y="273" text-anchor="middle">{{a}}°</text>
        }
        @if(db.terrainVisible()){
          <path [attr.d]="g.fill" fill="#32636c" opacity=".63"/>
          <path [attr.d]="g.outline" fill="none" stroke="#77dfd1" stroke-width="2"/>
          @for(peak of [db.profile().highest,db.profile().lowest];track $index){
            @if(peak){<circle [attr.cx]="x(peak.azimuth)" [attr.cy]="g.y(peak.angle)" r="4" fill="#a9f4df"/>}
          }
        }
        @for(block of g.blocks;track $index){
          <rect [attr.x]="block.x" [attr.width]="block.w" [attr.y]="block.y" [attr.height]="251-block.y" fill="#f1a066" opacity=".76"/>
        }
        <path [attr.d]="'M52 '+g.y(0)+'H976'" fill="none" stroke="#b6c9eb" stroke-dasharray="6 4"/>
        <path [attr.d]="'M'+x(db.azimuth())+' 16V252'" stroke="#fff" stroke-width="1.6"/>
        @if(db.now();as n){
          @for(body of [n.sun,n.moon];track $index){
            @let cx=x(body.azimuth);@let cy=g.y(body.altitude);
            <circle [attr.cx]="cx" [attr.cy]="cy" r="6.5" [attr.fill]="$first?'#ffd36b':'#dbe8ff'"/>
            <text [attr.x]="cx" [attr.y]="cy>42?cy-12:cy+23" text-anchor="middle">{{l($first?'Sun':'Moon')}}</text>
          }
        }
      </svg>
    </div>
    <label>{{l('Azimuth')}} · {{ui.angle(db.azimuth(),2)}}
      <input dir="ltr" type="range" min="0" max="359.9" step="0.1" #az [value]="db.azimuth()" (input)="db.aim(az.valueAsNumber)">
    </label>
    <div class="row">
      <span>┄ {{l('Theoretical horizon')}} 0°</span>
      <button [attr.aria-pressed]="db.terrainVisible()" (click)="db.terrainVisible.set(!db.terrainVisible())">⛰ {{l('Terrain')}}</button>
      <button [attr.aria-pressed]="db.obstacles.enabled()" (click)="db.obstacles.enabled.set(!db.obstacles.enabled())">▥ {{l('Obstacles')}}</button>
      <button (click)="db.direction.set(null)" [attr.aria-pressed]="db.direction()===null">◎ {{l('Moon')}}</button>
    </div>
    <div class="stats">
      <div>{{l('Terrain')}} · {{line.ray.azimuth}}°<b>{{ui.angle(line.terrain,2)}}</b></div>
      <div>{{line.obstacle?.name||l('Obstacles')}}<b>{{ui.angle(line.artificial,2)}}</b>
        @if(line.obstacle;as o){<small>{{o.source||l('Manual')}} · {{ui.number(o.distance,1,' m')}}</small>}
      </div>
      <div>{{l('Local horizon')}}<b>{{ui.angle(line.mask,2)}}</b>
        @if(!line.complete){<small class="warm">{{l('Insufficient data')}}</small>}
      </div>
      @if(db.now();as sky){
        <div>☾ · {{l('Direction')}}<b>{{ui.compass(sky.moon.azimuth)}} · {{ui.angle(sky.moon.azimuth,2)}}</b>
          <small>{{l(sky.moon.status)}} · Δh {{ui.angle(sky.moon.clearance,2)}}</small>
        </div>
      }
    </div>
    <small>{{l('Sampling limits')}} · {{l('Illustration')}} · {{l('Not to scale')}}</small>
  </section>`
})
export class HorizonProfileViewComponent{
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly axes=[0,45,90,135,180,225,270,315,360];
  readonly x=(az:number)=>52+924*az/360;
  readonly graph=computed(()=>{
    const p=this.db.profile(),n=this.db.now(),peaks=p.rays.map(r=>r.peak?.angle);
    const objects=p.enabled?p.objects.filter(o=>o.angle!==null):[];
    const levels=[...peaks,...objects.map(o=>o.angle),n?.moon.altitude,n?.sun.altitude].flatMap(a=>a==null?[]:[a]);
    const hi=Math.ceil(Math.max(5,...levels))+1,lo=Math.floor(Math.min(-1,...levels))-1;
    const y=(a:number)=>251-230*(a-lo)/(hi-lo);
    const ticks=Array.from({length:5},(_,i)=>{const v=lo+i*(hi-lo)/4;return {y:y(v),v};});
    let fill='',outline='',first=-1;
    for(let i=0;i<=361;i++){
      const h=i>360?undefined:peaks[i%360];
      if(h===undefined){
        if(first>=0)fill+='L'+this.x(i-1)+' 251H'+this.x(first)+'Z';
        first=-1;continue;
      }
      const segment=(first<0?'M':'L')+this.x(i)+' '+y(h);
      if(first<0)first=i;
      outline+=segment;fill+=segment;
    }
    const blocks=objects.flatMap(o=>[-360,0,360].flatMap(offset=>{
      const start=Math.max(0,o.azimuth+offset-o.width/2),end=Math.min(360,o.azimuth+offset+o.width/2);
      return end>start?[{x:this.x(start),w:Math.max(1,this.x(end)-this.x(start)),y:y(o.angle!)}]:[];
    }));
    return {ticks,y,fill,outline,blocks};
  });
  point(event:PointerEvent,box:DOMRect){
    const deg=((event.clientX-box.left)/box.width*1000-52)*360/924;
    this.db.aim(Math.max(0,Math.min(359.99,deg)));
  }
  move(event:PointerEvent,box:DOMRect){if(event.buttons===1)this.point(event,box);}
}

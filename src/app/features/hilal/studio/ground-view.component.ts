import { HilalHorizonService } from '../horizon/hilal-horizon.service';
import { Component, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { LunarSurfaceComponent } from '../lunar-view.component';
import { LunarFrame } from '../simulation';
import { clamp, HilalVision, projection, rad, wrap } from './hilal-vision';
import { cloudTexture, drawGrid, paintSky } from './sky-canvas';

@Component({
  selector:'app-ground-view',imports:[LunarSurfaceComponent],
  template:`
    @let f=frame();
    @let p=layout();
    @let mode=v.mode();
    <div class="stage" #host [attr.aria-label]="l('Ground view')" [class.pan]="mode===0"
      (pointerdown)="start($event)" (pointermove)="move($event)" (pointerup)="release()" (pointercancel)="release()" (lostpointercapture)="release()">
      <div class="field" [style.clip-path]="p.clip" [style.transform]="mode===2&&v.inverted()?'rotate(180deg)':''">
        <div class="image" [style.filter]="v.filter()">
          <canvas #sky></canvas>
          @if(p.moon;as m){
            @if(m.y-m.radius<p.horizon){
              <div class="visible" [style.height.px]="above()">
                <app-lunar-surface [style.width.px]="m.radius*2.06" [style.left.px]="m.x-m.radius*1.03"
                  [style.top.px]="m.y-m.radius*1.03" [style.transform]="m.transform" [style.opacity]="transmission()"
                  [frame]="f" [earthshine]="v.earthshine()"/>
              </div>
            }
          }
        </div>
        <canvas #relief></canvas>
        <canvas #grid [hidden]="!v.guides()"></canvas>
      </div>
      <div class="hud row between">
        <bdi>{{ui.compass(p.az)}} · {{ui.angle(p.az)}}</bdi>
        <span>{{l('Field of view')}} · <bdi>{{ui.angle(v.horizontal(),2)}}</bdi></span>
      </div>
      <div class="hud bottom row">
        @if(f.altitude+f.diameter/120<=0){<span class="warm">{{l('Moon')}} · {{l('Below horizon')}}</span>}
        @if(mode===0&&bearing()!==null){<button (click)="bearing.set(null)">◎ {{l('Moon')}}</button>}
        @if(mode===2&&v.inverted()){<span>↻ 180°</span>}
        @if(f.solarAltitude>=0){<span>{{l('Daylight')}}</span>}
      </div>
    </div>
    <div class="toolbar">
      <div class="row">
        @for(name of v.modes;track name){
          <button [attr.aria-pressed]="mode===$index" (click)="instrument.emit($index);bearing.set(null)">{{l($index===3?'Photography':name)}}</button>
        }
      </div>
      @switch(mode){
        @case(0){
          <label>{{l('Azimuth')}} · {{ui.angle(p.az)}} <input dir="ltr" #pan type="range" min="0" max="360" step=".1" [value]="p.az" (input)="bearing.set(+pan.value)"></label>
        }
        @case(1){
          <label>{{l('Magnification')}} ×{{v.binoculars()}} <input #power type="range" min="5" max="25" [value]="v.binoculars()" (input)="v.binoculars.set(+power.value)"></label>
        }
        @case(2){
          <label>{{l('Magnification')}} ×{{v.telescope()}} <input #scope type="range" min="10" max="180" [value]="v.telescope()" (input)="v.telescope.set(+scope.value)"></label>
          <label class="row"><input type="checkbox" [checked]="v.inverted()" (change)="v.inverted.set(!v.inverted())">↻ 180°</label>
        }
        @case(3){
          <label>36 × 24 mm · ƒ {{v.focal()}} mm <input #lens type="range" min="24" max="3000" step="1" [value]="v.focal()" (input)="v.focal.set(+lens.value)"></label>
        }
      }
      <label class="row"><input type="checkbox" [checked]="v.guides()" (change)="v.guides.set(!v.guides())">{{l('Reference lines')}}</label>
    </div>
    <small>@if(db.profile().highest||db.profile().objects.length){ {{l('Local horizon')}} · {{l('Sampling limits')}} }@else{ {{l('Horizon note')}} } @if(p.round){ · {{l('Field of view')}} ≈ {{mode===1?52:50}}° / ×{{mode===1?v.binoculars():v.telescope()}} }</small>
    @if(mode!==0){<small class="warm">{{l('Never aim binoculars or a telescope at the Sun.')}} <a href="https://science.nasa.gov/eclipses/safety/" target="_blank" rel="noopener">NASA ↗</a></small>}
  `,
  styles:[`
    :host{display:block;min-width:0}
    .stage{position:relative;isolation:isolate;height:var(--scene-height);overflow:hidden;background:radial-gradient(#142038,#020718 80%);font-variant-numeric:tabular-nums}
    .stage.pan{cursor:ew-resize;touch-action:pan-y}
    canvas,.field,.image,.visible{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
    .visible{overflow:hidden;mix-blend-mode:screen}
    app-lunar-surface{display:block;position:absolute}
    .hud{position:absolute;top:12px;inset-inline:12px;gap:5px;pointer-events:none}
    .hud>*{padding:5px 9px;font-size:12px;background:#071127bb;border-radius:8px}
    .hud button{pointer-events:auto}.bottom{top:auto;bottom:12px}
    .toolbar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:10px 14px}
    .toolbar .row{gap:5px}.toolbar label{font-size:12px}.toolbar label:not(.row){flex:1 1 130px;gap:1px}
    input[type=range]{padding:0;margin:0}
    .toolbar button{font-size:12px;min-height:36px;padding:6px 9px}
    small{display:block;padding:0 14px 10px}
  `]
})
export class GroundViewComponent {
  private readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly instrument=output<number>();
  readonly l=this.ui.label;
  readonly frame=input.required<LunarFrame>();
  readonly v=inject(HilalVision);
  readonly db=inject(HilalHorizonService);
  readonly bearing=this.db.direction;
  private readonly relief=viewChild.required<ElementRef<HTMLCanvasElement>>('relief');
  private readonly host=viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly sky=viewChild.required<ElementRef<HTMLCanvasElement>>('sky');
  private readonly grid=viewChild.required<ElementRef<HTMLCanvasElement>>('grid');
  private readonly size=signal({w:1,h:1});
  private readonly texture=cloudTexture();
  private watcher?:ResizeObserver;
  private drag?:{x:number;az:number;id:number};
  readonly layout=computed(()=>{
    const {w,h}=this.size();
    return projection(this.frame(),w,h,this.v.horizontal(),this.v.mode(),this.bearing());
  });
  readonly above=computed(()=>clamp(this.layout().horizon,0,this.size().h));
  readonly transmission=computed(()=>{
    const a=this.v.air(),f=this.frame();
    const low=Math.exp(-Math.max(0,f.altitude)/8);
    const veil=(a.mist*.013+a.dust*.018)*(.28+low);
    const scatter=clamp((f.solarAltitude+9)/15)*(.39+a.sky*.004)+a.pollution*.002;
    return clamp((1-scatter)*a.transparency/100*Math.exp(-veil)*(1-a.cloud/100)**1.6);
  });
  constructor(){
    afterNextRender(()=>{
      const el=this.host().nativeElement;
      this.watcher=new ResizeObserver(()=>this.size.set({w:el.clientWidth,h:el.clientHeight}));
      this.watcher.observe(el);
    });
    effect(()=>{
      const p=this.layout();
      if(p.w<=1||p.h<=1)return;
      const setup=(el:HTMLCanvasElement)=>{
        const d=Math.min(devicePixelRatio||1,2);
        const width=Math.round(p.w*d),height=Math.round(p.h*d);
        if(el.width!==width||el.height!==height){el.width=width;el.height=height;}
        const ctx=el.getContext('2d')!;
        ctx.setTransform(d,0,0,d,0,0);
        return ctx;
      };
      paintSky(setup(this.sky().nativeElement),p,this.frame(),this.v.air(),this.texture);
      this.drawHorizon(setup(this.relief().nativeElement),p);
      drawGrid(setup(this.grid().nativeElement),p,this.frame(),a=>this.ui.compass(a),a=>this.ui.angle(a),this.l('Moon'));
    });
  }
  private drawHorizon(ctx:CanvasRenderingContext2D,p:ReturnType<typeof projection>){
    ctx.clearRect(0,0,p.w,p.h);
    const profile=this.db.profile();
    const band=(az:number,width:number,height:number,color:string)=>{
      const left=p.point(az-width/2,height,0),right=p.point(az+width/2,height,0);
      if(!left||!right||right.x<0||left.x>p.w)return;
      ctx.beginPath();ctx.moveTo(left.x,left.y);ctx.lineTo(right.x,right.y);
      ctx.lineTo(right.x,p.h);ctx.lineTo(left.x,p.h);ctx.closePath();
      ctx.fillStyle=color;ctx.fill();
    };
    if(this.db.terrainVisible()&&profile.highest){
      for(const ray of profile.rays){
        if(ray.peak)band(ray.azimuth,1,ray.peak.angle,ray.complete?'#16343e':'#365660aa');
      }
    }
    if(profile.enabled)for(const o of profile.objects){
      if(o.angle===null)continue;
      const count=Math.ceil(o.width),width=o.width/count;
      for(let i=0;i<count;i++)band(o.azimuth-o.width/2+(i+.5)*width,width,o.angle,'#aa6749');
    }
  }
  start(event:PointerEvent){
    if(this.v.mode()!==0||event.target!==this.host().nativeElement)return;
    this.host().nativeElement.setPointerCapture(event.pointerId);
    this.drag={x:event.clientX,az:this.layout().az,id:event.pointerId};
  }
  move(event:PointerEvent){
    if(this.drag?.id!==event.pointerId)return;
    this.bearing.set(wrap(this.drag.az-Math.atan((event.clientX-this.drag.x)/this.layout().f)/rad));
  }
  release(){this.drag=undefined;}
  ngOnDestroy(){this.watcher?.disconnect();}
}

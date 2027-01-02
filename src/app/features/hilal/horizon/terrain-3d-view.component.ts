import { Component, ElementRef, afterNextRender, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HilalHorizonService } from './hilal-horizon.service';
import { Terrain3dService } from './terrain-3d.service';

@Component({
  selector:'app-terrain-3d-view',imports:[RouterLink],providers:[Terrain3dService],styleUrl:'./horizon.css',
  template:`
    <section class="panel stack">
      <div class="row between">
        <h2>{{l('Terrain')}} 3D · {{ui.compass(db.azimuth())}}</h2>
        <a routerLink="/hilal/studio" fragment="ground">Hilal Studio ↗</a>
      </div>
      @if(db.profile().highest&&!failed()){
        <div class="row">
          <button (click)="overview.set(false)" [attr.aria-pressed]="!overview()">{{l('Ground view')}}</button>
          <button (click)="overview.set(true)" [attr.aria-pressed]="overview()">{{l('Overview')}}</button>
          @if(db.now();as sky){
            @for(body of [sky.moon,sky.sun];track $index){
              <button (click)="focus(body.azimuth,body.altitude,$first)">{{$first?'☾':'☀'}} {{ui.angle(body.azimuth)}} · {{l(body.status)}}</button>
            }
          }
        </div>
      }@else{
        <p role="status">{{failed()?'WebGL':'DEM'}} · {{ui.missing}} · {{l('Horizon profile')}} ↓</p>
      }
      <canvas #surface class="terrain-canvas" [hidden]="!db.profile().highest||failed()"
        [attr.aria-label]="l('Terrain')+' 3D'" (webglcontextlost)="lost($event)"
        (pointerdown)="start($event)" (pointermove)="move($event)" (lostpointercapture)="release()"></canvas>
      @if(db.profile().highest&&!failed()){
        <div class="fields">
          <label>{{l('Azimuth')}} · {{ui.angle(db.azimuth())}}
            <input #yaw type="range" dir="ltr" min="0" max="359.9" step=".1" [value]="db.azimuth()" (input)="db.aim(yaw.valueAsNumber)">
          </label>
          <label>{{l('Tilt')}} · {{ui.angle(pitch())}}
            <input #tilt type="range" dir="ltr" [min]="overview()?5:-89" max="89" step=".1" [value]="pitch()" (input)="setPitch(tilt.valueAsNumber)">
          </label>
          @if(!overview()){
            <label>{{l('Field of view')}} · {{ui.angle(fov())}}
              <input #angle type="range" dir="ltr" min="10" max="100" [value]="fov()" (input)="fov.set(angle.valueAsNumber)">
            </label>
          }
        </div>
        <div class="row">
          <button [attr.aria-pressed]="db.terrainVisible()" (click)="db.terrainVisible.set(!db.terrainVisible())">⛰ {{l('Terrain')}}</button>
          <button [attr.aria-pressed]="db.obstacles.enabled()" (click)="db.obstacles.enabled.set(!db.obstacles.enabled())">▥ {{l('Obstacles')}}</button>
          <span>{{l('Local horizon')}} · {{ui.angle(db.line().mask,2)}}</span>
          @if(!db.line().complete){<span class="warm">{{l('Insufficient data')}}</span>}
        </div>
        <small>{{l('Illustration')}} · ☀ / ☾ · {{l('Obstacles')}} · {{l('Not to scale')}} · {{l('Sampling limits')}}</small>
      }
    </section>`
})
export class Terrain3dViewComponent{
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly overview=signal(false);readonly fov=signal(46);
  private readonly ground=signal(4);private readonly orbit=signal(40);
  readonly failed=signal(false);
  private readonly surface=viewChild.required<ElementRef<HTMLCanvasElement>>('surface');
  private readonly scene=inject(Terrain3dService);
  private readonly size=signal({w:0,h:0});
  private watcher?:ResizeObserver;
  private drag?:{id:number;x:number;y:number;az:number;tilt:number};
  private ready=false;
  constructor(){
    afterNextRender(()=>{
      const el=this.surface().nativeElement;
      this.watcher=new ResizeObserver(()=>this.size.set({w:el.clientWidth,h:el.clientHeight}));
      this.watcher.observe(el);
    });
    effect(()=>{
      const p=this.db.profile(),{w,h}=this.size();
      if(!w||!h||!p.highest||this.failed())return;
      try{
        if(!this.ready){this.scene.start(this.surface().nativeElement);this.ready=true;}
        this.scene.resize(w,h);
        this.scene.build(p);
        untracked(()=>this.render());
      }catch{this.failed.set(true);}
    });
    effect(()=>{this.size();this.db.profile();this.render();});
  }
  private render(){
    if(!this.ready||this.failed()||!this.db.profile().highest)return;
    try{this.scene.draw(this.db.now(),this.db.azimuth(),this.pitch(),this.fov(),this.overview(),this.db.terrainVisible());}
    catch{this.failed.set(true);}
  }
  pitch(){return this.overview()?this.orbit():this.ground();}
  setPitch(value:number){(this.overview()?this.orbit:this.ground).set(Math.max(this.overview()?5:-89,Math.min(89,value)));}
  focus(az:number,alt:number,moon:boolean){
    this.overview.set(false);this.setPitch(alt);
    if(moon)this.db.direction.set(null);else this.db.aim(az);
  }
  start(e:PointerEvent){
    this.surface().nativeElement.setPointerCapture(e.pointerId);
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,az:this.db.azimuth(),tilt:this.pitch()};
  }
  move(e:PointerEvent){
    if(!this.drag||this.drag.id!==e.pointerId)return;
    const scale=(this.overview()?58:this.fov())/Math.max(1,this.size().h);
    this.db.aim(this.drag.az+(this.drag.x-e.clientX)*scale);
    this.setPitch(this.drag.tilt+(e.clientY-this.drag.y)*scale);
  }
  release(){this.drag=undefined;}
  lost(e:Event){e.preventDefault();this.failed.set(true);}
  ngOnDestroy(){this.watcher?.disconnect();this.scene.dispose();}
}

import { Component, ElementRef, afterNextRender, effect, inject, input, signal, viewChild } from '@angular/core';
import { HilalCameraService, Shot } from './hilal-camera.service';
import { HilalRenderingService, Meter } from './hilal-rendering.service';
import { meters } from './camera-configuration.service';

@Component({
  selector:'app-hilal-framing-view',styleUrl:'./camera.css',
  template:`
    @let a=shot();@let v=a.visualFrame;
    <div class="view" [class.mini]="small()">
      <div class="negative" dir="ltr" [style.width.%]="100" [style.max-width]="(small()?17:65)*a.optics.width/a.optics.height+(small()?'rem':'vh')">
        <canvas #surface [attr.aria-label]="l('Photography')+' · '+l('Moon')" [style.aspect-ratio]="a.optics.width+'/'+a.optics.height"
          (pointerdown)="start($event)" (pointermove)="move($event)" (lostpointercapture)="drag=null"></canvas>
        @if(!small()&&cam.guide()){
          <div class="thirds"></div>
          @if(v.moon&&v.framed){
            <div class="target" [style.left.%]="100*v.moon.x/a.optics.nx" [style.top.%]="100*v.moon.y/a.optics.ny"></div>
          }
        }
        @if(!v.framed){<span class="outside" dir="auto">{{l('Out of frame')}}</span>}
      </div>
    </div>
    @if(!small()){
      <div class="row spread">
        <small>{{l('Field of view')}} · {{ui.angle(a.field,3)}} @if(a.visual){ · {{l('Illustration')}} }@else{ · {{a.optics.nx}} × {{a.optics.ny}} px }</small>
        <div class="row">
          <button [attr.aria-pressed]="cam.guide()" (click)="cam.guide.set(!cam.guide())">⊞ {{l('Reference lines')}}</button>
          <button (click)="cam.follow()">◎ {{l('Moon')}}</button>
          <button (click)="download()" [disabled]="!meter()">↓ PNG</button>
        </div>
      </div>
      @if(!a.visual){
        @if(meter();as m){
          <div class="meter">
            <div class="histogram" dir="ltr" role="img" [attr.aria-label]="l('Histogram')">
              @for(bar of m.histogram;track $index){<i [style.height.%]="bar"></i>}
            </div>
            <div><b>{{l('Histogram')}} · {{l('Illustration')}}</b>
              <small>{{l(meters[a.s.exposure.meter])}} · {{ui.number(m.level,1,' %')}}</small>
              <small>◼ {{ui.number(m.black,2,' %')}} · ◻ {{ui.number(m.white,2,' %')}}</small>
            </div>
          </div>
        }
      }
      <small>{{l('Simulation only')}} · <a href="https://science.nasa.gov/svs/cgi-moon-kit/" target="_blank" rel="noopener">NASA / GSFC · LROC / ASU</a></small>
    }
    @if(error()){<small role="alert">{{ui.missing}}</small>}`
})
export class HilalFramingViewComponent{
  readonly cam=inject(HilalCameraService);readonly l=this.cam.l;readonly ui=this.cam.ui;
  readonly meters=meters;readonly shot=input.required<Shot>();readonly small=input(false);
  readonly meter=signal<Meter|null>(null);readonly error=signal(false);
  private readonly surface=viewChild.required<ElementRef<HTMLCanvasElement>>('surface');
  private readonly engine=inject(HilalRenderingService);
  private readonly ready=signal(false);
  drag:{id:number;az:number;alt:number;x:number;y:number;width:number}|null=null;
  constructor(){
    afterNextRender(()=>this.ready.set(true));
    effect(()=>{
      if(!this.ready())return;
      try{
        const result=this.engine.draw(this.surface().nativeElement,this.shot(),this.small());
        this.meter.set(result);this.error.set(!result);
      }catch{this.meter.set(null);this.error.set(true);}
    });
  }
  start(e:PointerEvent){
    if(this.small())return;
    const target=this.surface().nativeElement,v=this.shot().visualFrame;
    target.setPointerCapture(e.pointerId);
    this.drag={id:e.pointerId,az:v.az,alt:v.alt,x:e.clientX,y:e.clientY,width:target.clientWidth};
  }
  move(e:PointerEvent){
    const d=this.drag;if(!d||d.id!==e.pointerId||!d.width)return;
    const s=this.shot(),aim=this.cam.field.pan(d.az,d.alt,s.aim.roll,(e.clientX-d.x)/d.width,(e.clientY-d.y)/d.width,s.field);
    this.cam.db.aim(aim.az);this.cam.pitch.set(aim.alt);
  }
  download(){
    const canvas=this.surface().nativeElement;
    canvas.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);
      a.download='lunaris-hilal-simulation-'+this.cam.h.simulationTime()+'.png';
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  }
}

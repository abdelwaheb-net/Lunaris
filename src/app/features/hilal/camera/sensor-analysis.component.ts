import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HilalCameraService } from './hilal-camera.service';
import { formats, lenses } from './camera-configuration.service';

@Component({
  selector:'app-sensor-analysis',imports:[RouterLink],styleUrl:'./camera.css',
  template:`
    @if(cam.shot();as a){
      @let s=a.s;@let b=s.sensor;@let o=a.optics;@let r=a.analysis;
      <section class="tray">
        <div class="row spread">
          <h2>{{l('Sensor analysis')}}</h2>
          @if(report()){<a routerLink="/hilal/camera">Hilal Camera ↗</a>}
        </div>
        <small><bdi>{{b.brand}} {{b.model}}</bdi> · {{ui.number(b.mmX,4)}} × {{ui.number(b.mmY,4)}} mm · {{b.nx}} × {{b.ny}} px · {{formats[s.format]}}</small>
        <small>{{h.time.format(h.simulationTime(),'stamp')}} · <bdi>{{h.site().timezone}}</bdi> · {{s.lens.name||l(lenses[s.lens.type])}}
          · {{ui.number(o.focal,2,' mm')}} · ƒ/{{ui.number(o.aperture,2)}} · ISO {{s.exposure.iso}} · {{ui.number(s.exposure.seconds,7,' s')}} · {{s.exposure.kelvin}} K · {{s.exposure.ev}} EV</small>
        <div class="facts">
          <div>{{l('Field of view')}} · X / Y / D<b>{{ui.angle(o.h,3)}} × {{ui.angle(o.v,3)}} · {{ui.angle(o.d,3)}}</b></div>
          <div>{{l('Native sensor')}}<b>{{ui.number(b.nx*b.ny/1000000,2,' MP')}} · {{ui.number(o.pitchX*1000,3)}} × {{ui.number(o.pitchY*1000,3,' µm')}}</b></div>
          <div>{{l('Crop factor')}} ×{{ui.number(o.crop,2)}}<b>{{o.nx}} × {{o.ny}} px · {{ui.number(o.nx*o.ny/1000000,2,' MP')}}</b></div>
          <div>{{l('Sampling')}} · X / Y<b>{{ui.number(o.scaleX,3)}} × {{ui.number(o.scaleY,3,' ″/px')}}</b></div>
          <div>☾ · Ø / {{l('Width')}}<b>{{ui.number(r.diskX,2,' px')}} / {{ui.number(r.width,2,' px')}}</b></div>
          <div>Rayleigh · 550 nm<b>{{ui.number(r.rayleigh,3,' ″')}} · Airy Ø {{ui.number(r.airy,2,' px')}}</b></div>
          <div>{{l('Focus')}} · {{l('Motion blur')}}<b>{{ui.number(r.defocus,2,' px')}} · {{ui.number(a.effect.trail,2,' px')}}</b></div>
          <div>{{l('Camera')}} · Az / h / ↻<b>{{ui.angle(a.framing.az,3)}} / {{ui.angle(a.framing.alt,3)}} / {{ui.angle(a.framing.roll)}}</b></div>
          <div>☾ · X / Y<b>{{a.framing.framed?ui.number(a.framing.moon?.x,1)+' / '+ui.number(a.framing.moon?.y,1)+' px':l('Out of frame')}}</b></div>
        </div>
        @if(!a.effect.sharp){<p class="warn">{{l('Resolution warning')}}</p>}
        @if(report()){
          <small>{{l('Atmosphere')}} · {{l('Illustration')}} · {{l('Humidity')}} {{s.exposure.humidity}} % · {{l('Seeing')}} {{s.exposure.seeing}} ″
            @for(item of cam.vision.layers;track item[0]){ · {{l(item[1])}} {{ui.number(a.air[item[0]],1,' %')}} }
          </small>
        }
        <small>{{l('Sampling note')}} {{l('Simulation only')}}</small>
      </section>
    }`
})
export class SensorAnalysisComponent{
  readonly report=input(false);readonly cam=inject(HilalCameraService);readonly h=this.cam.h;
  readonly ui=this.cam.ui;readonly l=this.cam.l;readonly formats=formats;readonly lenses=lenses;
}

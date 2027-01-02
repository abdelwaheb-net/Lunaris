import { Component, inject, linkedSignal, untracked } from '@angular/core';
import { HilalCameraService } from './hilal-camera.service';
import { HilalWeatherComponent } from '../weather.component';
import { defaults, clamp } from '../studio/hilal-vision';

@Component({
  selector:'app-atmospheric-photography',imports:[HilalWeatherComponent],styleUrl:'./camera.css',
  template:`
    @let x=cam.setup().exposure;
    <section class="tray">
      <div class="row spread"><h2>{{l('Atmosphere')}} · {{l('Manual')}}</h2><button (click)="reset()">{{l('Reset')}}</button></div>
      <small>{{l('Simulation only')}}</small>
      <div class="fields">
        @for(item of v.layers;track item[0]){
          <label>{{l(item[1])}} · {{ui.number(v.air()[item[0]],0,' %')}}
            <input type="range" min="0" max="100" #value dir="ltr" [value]="v.air()[item[0]]" (input)="v.adjust(item[0],value.valueAsNumber)">
          </label>
        }
        <label>{{l('Humidity')}} · {{x.humidity}} %
          <input type="range" min="0" max="100" #rh dir="ltr" [value]="x.humidity" (input)="cam.configs.exposure({humidity:rh.valueAsNumber})">
        </label>
        <label>{{l('Seeing')}} · {{ui.number(x.seeing,1,' ″')}}
          <input type="range" min="0" max="20" step=".1" #seeing dir="ltr" [value]="x.seeing" (input)="cam.configs.exposure({seeing:seeing.valueAsNumber})">
        </label>
      </div>
      <button (click)="target.set(cam.h.simulationTime())">{{l('Forecast weather')}} · {{cam.h.time.format(cam.h.simulationTime(),'stamp')}}</button>
      <app-hilal-weather #forecast [detailed]="true" [at]="target()"/>
      @if(forecast.weather.data()?.value?.humidity!=null||forecast.weather.data()?.value?.cloud!=null){
        <button (click)="copy(forecast)">{{l('Apply')}} · {{l('Cloud cover')}} / {{l('Humidity')}} · {{l('Forecast weather')}}</button>
      }
      <small>{{l('Weather note')}}</small>
    </section>`
})
export class AtmosphericPhotographyComponent{
  readonly cam=inject(HilalCameraService);readonly v=this.cam.vision;readonly ui=this.cam.ui;readonly l=this.cam.l;
  readonly target=linkedSignal({source:()=>this.cam.h.forecast(),computation:()=>untracked(this.cam.h.simulationTime)});
  reset(){this.v.air.set(defaults());this.cam.configs.exposure({humidity:40,seeing:2});}
  copy(component:HilalWeatherComponent){
    const point=component.weather.data()?.value;
    if(point?.cloud!=null)this.v.adjust('cloud',clamp(point.cloud,0,100));
    if(point?.humidity!=null)this.cam.configs.exposure({humidity:clamp(point.humidity,0,100)});
  }
}

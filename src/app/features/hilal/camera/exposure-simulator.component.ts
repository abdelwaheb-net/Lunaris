import { Component, inject } from '@angular/core';
import { HilalCameraService } from './hilal-camera.service';
import { meters } from './camera-configuration.service';
import { recipes } from './exposure-simulation.service';
import { PhotoValueComponent } from './photo-value.component';

@Component({
  selector:'app-exposure-simulator',imports:[PhotoValueComponent],styleUrl:'./camera.css',
  template:`
    @let s=c.setup();@let x=s.exposure;
    <section class="tray">
      <h2>{{l('Exposure')}}</h2>
      <div class="row">@for(r of recipes;track r.label){<button (click)="cam.preset($index)">{{l(r.label)}}</button>}</div>
      <small>{{l('Simulation only')}}</small>
      <div class="fields">
        <app-photo-value [label]="s.sensor.maxISO?'ISO':'ISO ≈'" [min]="25" [max]="s.sensor.maxISO||4000000" [value]="x.iso" [step]="1" (edit)="c.exposure({iso:$event})"/>
        <app-photo-value [label]="l('Aperture')+' · f/'" [min]="s.lens.fastest" [max]="128" [value]="s.lens.aperture" (edit)="c.lens({aperture:$event})"/>
      </div>
      @if(!s.sensor.maxISO){<small>ISO · {{l('Illustration')}} · {{l('Simulation only')}}</small>}
      <app-photo-value [label]="l('Shutter speed')+' · s'" [min]="1/64000" [max]="600" [value]="x.seconds" (edit)="c.exposure({seconds:$event})"/>
      <div class="row">@for(n of [2000,1000,500,250,125,60,30,15,4,1];track n){
        <button (click)="c.exposure({seconds:1/n})" [attr.aria-pressed]="x.seconds===1/n">1/{{n}}</button>
      }</div>
      <label>{{l('Exposure')}} · {{ui.number(x.ev,2,' EV')}}
        <input type="range" dir="ltr" min="-6" max="6" step=".25" #ev [value]="x.ev" (input)="c.exposure({ev:ev.valueAsNumber})">
      </label>
      <label>{{l('White balance')}} · {{x.kelvin}} K
        <input type="range" dir="ltr" min="1500" max="15000" step="50" #wb [value]="x.kelvin" (input)="c.exposure({kelvin:wb.valueAsNumber})">
      </label>
      <select #meter [attr.aria-label]="l('Exposure')" (change)="c.exposure({meter:+meter.value})">
        @for(m of meters;track m){<option [value]="$index" [selected]="$index===x.meter">{{l(m)}}</option>}
      </select>
      @if(cam.shot();as a){
        <div class="band">
          <b>EV₁₀₀ {{ui.number(a.effect.ev100,2)}} · Δ {{ui.number(a.effect.relative,2,' EV')}}</b>
          <small>{{l('Motion blur')}} ≈ {{ui.number(a.effect.trail,2,' px')}} · {{l('Noise')}} ≈ {{ui.number(a.effect.grain,1)}} / 255</small>
        </div>
      }
    </section>`
})
export class ExposureSimulatorComponent{
  readonly cam=inject(HilalCameraService);readonly ui=this.cam.ui;readonly l=this.cam.l;readonly c=this.cam.configs;
  readonly recipes=recipes;readonly meters=meters;
}

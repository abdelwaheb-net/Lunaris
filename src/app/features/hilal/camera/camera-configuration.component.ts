import { Component, computed, inject } from '@angular/core';
import { HilalCameraService } from './hilal-camera.service';
import { aspects, bodies, formats, library, Sensor } from './camera-configuration.service';
import { PhotoValueComponent } from './photo-value.component';

@Component({
  selector:'app-camera-configuration',imports:[PhotoValueComponent],styleUrl:'./camera.css',
  template:`
    @let s=c.setup();@let b=s.sensor;
    <section class="tray">
      <h2>{{l('Camera')}}</h2>
      <label>{{l('Model')}}
        <select #body (change)="choose(+body.value)">
          <option value="-1" [selected]="index()<0">{{l('Custom sensor')}}</option>
          @for(p of library;track p.url){<option [value]="$index" [selected]="$index===index()">{{p.sensor.brand}} {{p.sensor.model}}</option>}
        </select>
      </label>
      @if(index()>=0){<a [href]="library[index()].url" target="_blank" rel="noopener noreferrer">{{l('Source')}} · {{b.brand}} ↗</a>}
      <label>{{l('Camera')}}
        <select #kind (change)="custom(+kind.value)">
          @for(type of bodies;track type){<option [value]="$index" [selected]="$index===b.type">{{l(type)}}</option>}
        </select>
      </label>
      @if(index()<0){<small>{{l('Custom sensor')}} · {{l('Manual')}} · {{l('Simulation only')}}</small>}
      <div class="fields">
        <label>{{l('Brand')}}<input #brand maxlength="80" [value]="b.brand" (change)="c.sensor({brand:brand.value.trim()})"></label>
        <label>{{l('Model')}}<input #name maxlength="80" [value]="b.model" (change)="c.sensor({model:name.value.trim()})"></label>
        <app-photo-value label="X · mm" [value]="b.mmX" [min]=".5" [max]="100" (edit)="c.sensor({mmX:$event})"/>
        <app-photo-value label="Y · mm" [value]="b.mmY" [min]=".5" [max]="100" (edit)="c.sensor({mmY:$event})"/>
        <app-photo-value label="X · px" [value]="b.nx" [min]="32" [step]="1" (edit)="c.sensor({nx:$event})"/>
        <app-photo-value label="Y · px" [value]="b.ny" [min]="32" [step]="1" (edit)="c.sensor({ny:$event})"/>
        <app-photo-value label="X · µm/px" [value]="round(1000*b.mmX/b.nx)" [min]=".005" [max]="3125" (edit)="c.sensor({mmX:b.nx*$event/1000})"/>
        <app-photo-value label="Y · µm/px" [value]="round(1000*b.mmY/b.ny)" [min]=".005" [max]="3125" (edit)="c.sensor({mmY:b.ny*$event/1000})"/>
        <label>{{l('Aspect ratio')}}<select #ratio (change)="c.patch({aspect:+ratio.value})">
          @for(v of aspects;track v){<option [value]="$index" [selected]="$index===s.aspect">{{l(v)}}</option>}
        </select></label>
        <label>{{l('Image format')}}<select #format (change)="c.patch({format:+format.value})">
          @for(v of formats;track v){<option [value]="$index" [selected]="$index===s.format">{{v}}</option>}
        </select></label>
      </div>
      <app-photo-value label="ISO max · 0 = —" [value]="b.maxISO" [max]="4000000" [step]="1" (edit)="c.sensor({maxISO:$event})"/>
      <small>↓ PNG · {{l('Illustration')}} · {{l('High resolution')}} ≤ 1 440 px</small>
    </section>`
})
export class CameraConfigurationComponent{
  readonly cam=inject(HilalCameraService);readonly c=this.cam.configs;readonly l=this.cam.l;
  readonly library=library;readonly bodies=bodies;readonly aspects=aspects;readonly formats=formats;
  readonly index=computed(()=>library.findIndex(({sensor})=>
    (Object.keys(sensor) as (keyof Sensor)[]).every(k=>sensor[k]===this.c.setup().sensor[k])));
  round(v:number){return +v.toFixed(5);}
  choose(index:number){if(index<0)this.custom(5);else this.c.sensor(library[index].sensor);}
  custom(type:number){this.c.sensor({type,brand:'',model:'',maxISO:0});}
}

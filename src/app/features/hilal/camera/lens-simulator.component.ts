import { Component, inject } from '@angular/core';
import { HilalCameraService } from './hilal-camera.service';
import { lenses } from './camera-configuration.service';
import { PhotoValueComponent } from './photo-value.component';

@Component({
  selector:'app-lens-simulator',imports:[PhotoValueComponent],styleUrl:'./camera.css',
  template:`
    @let v=c.setup().lens;@let o=cam.optics();
    <section class="tray">
      <h2>{{l('Lens')}}</h2>
      <label>{{l('Lens')}}<select #kind (change)="c.lens({type:+kind.value})">
        @for(item of lenses;track item){<option [value]="$index" [selected]="$index===v.type">{{l(item)}}</option>}
      </select></label>
      <label>{{l('Name')}}<input #name maxlength="80" [value]="v.name" (change)="c.lens({name:name.value.trim()})"></label>
      <app-photo-value [label]="l('Focal length')+' · mm'" [value]="v.focal" [min]="1" [max]="20000" (edit)="c.lens({focal:$event})"/>
      <div class="row">
        @for(mm of [24,50,200,400,600,1000];track mm){
          <button [attr.aria-pressed]="v.focal===mm" (click)="c.lens({focal:mm})">{{mm}}</button>
        }
      </div>
      <div class="fields">
        <app-photo-value [label]="l('Aperture')+' max · f/'" [value]="v.fastest" [min]=".5" [max]="128" (edit)="c.lens({fastest:$event})"/>
        <app-photo-value [label]="l('Aperture')+' · f/'" [value]="v.aperture" [min]="v.fastest" [max]="128" (edit)="c.lens({aperture:$event})"/>
        <app-photo-value label="Ø max · mm" [value]="round(v.focal/v.fastest)" [min]="v.focal/128" [max]="2*v.focal" (edit)="diameter($event)"/>
        <app-photo-value [label]="l('Converter')+' ×'" [value]="v.converter" [min]=".3" [max]="5" (edit)="c.lens({converter:$event})"/>
        <app-photo-value label="Barlow ×" [value]="v.multiplier" [min]=".3" [max]="5" (edit)="c.lens({multiplier:$event})"/>
        <app-photo-value [label]="l('Crop factor')+' · px ×'" [value]="c.setup().crop" [min]="1" [max]="16" (edit)="c.patch({crop:$event})"/>
        <app-photo-value [label]="l('Focus')+' · m (0 = ∞)'" [value]="v.focus" [max]="10000000" (edit)="c.lens({focus:$event})"/>
      </div>
      <div class="band">
        <b>{{ui.number(o.focal,2,' mm')}} · ƒ/{{ui.number(o.aperture,2)}} · Ø {{ui.number(o.pupil,2,' mm')}}</b>
        <small>35 mm ≈ {{ui.number(o.equivalent,1,' mm')}} · {{l('Crop factor')}} ×{{ui.number(o.crop,3)}}</small>
      </div>
      <button (click)="general()">{{l('Photography')}} · {{l('Settings')}} ↗</button>
    </section>`
})
export class LensSimulatorComponent{
  readonly cam=inject(HilalCameraService);readonly c=this.cam.configs;readonly ui=this.cam.ui;readonly l=this.cam.l;
  readonly lenses=lenses;round(n:number){return +n.toFixed(4);}
  diameter(d:number){
    const v=this.c.setup().lens,fastest=v.focal/d;
    this.c.lens({fastest,aperture:v.type===6?fastest:Math.max(fastest,v.aperture)});
  }
  general(){const p=this.ui.prefs.value();this.c.lens({focal:p.focal,aperture:p.aperture,fastest:p.aperture,focus:0,converter:1,multiplier:1});}
}

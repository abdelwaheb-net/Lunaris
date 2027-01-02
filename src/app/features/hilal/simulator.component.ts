import { HilalCameraService } from './camera/hilal-camera.service';
import { HorizonSummaryComponent } from './horizon/horizon-summary.component';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Temporal } from '@js-temporal/polyfill';
import { Location } from '../../models/astronomy.models';
import { ExpertiseSelectorComponent } from '../../shared/expertise-selector.component';
import { HilalSimulation } from './hilal-simulation';
import { HilalVision } from './studio/hilal-vision';
import { evening } from './crescent';
import { atLocal, lunarFrame, modes, atmospheres } from './simulation';
import { LunarViewComponent, PhaseDiscComponent } from './lunar-view.component';
import { SiteControlsComponent } from './site-controls.component';
import { regions } from './regions';

@Component({
  imports:[HorizonSummaryComponent,DatePipe,RouterLink,ExpertiseSelectorComponent,LunarViewComponent,PhaseDiscComponent,SiteControlsComponent],
  templateUrl:'./simulator.component.html',styleUrl:'./simulator.component.css'
})
export class SimulatorComponent extends HilalSimulation {
  private readonly vision=inject(HilalVision);
  readonly camera=inject(HilalCameraService);
  readonly mode=this.vision.mode;
  readonly modes=modes;
  readonly air=signal(0);
  readonly airs=atmospheres;
  readonly brightness=signal(1);
  readonly rotation=signal(0);
  readonly zoom=signal(1);
  readonly earthshine=this.vision.earthshine;
  readonly ref=signal<Location>(regions[0]);
  readonly regions=regions;
  readonly comparison=computed(()=>lunarFrame(this.instant(),this.ref()));
  readonly dates=computed(()=>{
    const p=this.h.site(),clock=this.clock();
    const start=Temporal.PlainDate.from(this.date());
    return [-2,-1,0,1,2].map(delta=>{
      const date=start.add({days:delta}).toString();
      const instant=atLocal(date,clock,p.timezone);
      return {delta,date,instant,frame:instant==null?null:lunarFrame(instant,p),e:evening(date,p)};
    });
  });
  readonly contrast=computed(()=>{
    const f=this.frame();
    if(!f)return this.ui.missing;
    if(f.altitude<0)return this.l('Below horizon');
    if(f.solarAltitude>=0||this.air()===2||this.air()===3||this.air()===4)return this.l('Low');
    if(f.solarAltitude>-6||this.air()!==0)return this.l('Reduced');
    return this.l('Favorable');
  });
  readonly difficulty=computed(()=>{
    const e=this.h.forecast(),f=this.frame();
    if(!f||e.sunset==null||e.moonset==null)return this.ui.missing;
    if(this.instant()<e.sunset||this.instant()>=e.moonset||f.altitude<0)return this.l('Outside window');
    const r=this.h.result().rating;
    if(this.mode()===0 && r==='hard')return this.l('Optical aid');
    if(this.mode()===3)return this.l('No camera prediction');
    return this.h.rating(r);
  });
  readonly tips=['Open horizon','Stabilize binoculars','Start at low power','Tripod and bracket'];
  constructor(){
    super();
    if(this.h.site().city===regions[0].city)this.ref.set(regions[1]);
  }
}

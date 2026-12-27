import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { Temporal } from '@js-temporal/polyfill';
import { hour, minute } from '../../core/config';
import { Location } from '../../models/astronomy.models';
import { ExpertiseSelectorComponent } from '../../shared/expertise-selector.component';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { evening, Evening, localDate } from './crescent';
import { atLocal, lunarFrame, modes, atmospheres } from './simulation';
import { LunarViewComponent, PhaseDiscComponent } from './lunar-view.component';
import { SiteControlsComponent } from './site-controls.component';
import { regions } from './regions';
import { opportunity } from './crescent';

@Component({
  imports:[DatePipe,RouterLink,ExpertiseSelectorComponent,LunarViewComponent,PhaseDiscComponent,SiteControlsComponent],
  templateUrl:'./simulator.component.html',styleUrl:'./simulator.component.css'
})
export class SimulatorComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly time=this.h.time;
  readonly mode=signal(0);
  readonly modes=modes;
  readonly air=signal(0);
  readonly airs=atmospheres;
  readonly brightness=signal(1);
  readonly rotation=signal(0);
  readonly zoom=signal(1);
  readonly earthshine=signal(true);
  readonly speed=signal(1);
  readonly playing=signal(false);
  readonly failed=signal(false);
  readonly ref=signal<Location>(regions[0]);
  readonly regions=regions;
  readonly day=computed(()=>Temporal.PlainDate.from(this.date()));
  readonly start=computed(()=>this.day().toZonedDateTime(this.h.site().timezone).epochMilliseconds);
  readonly end=computed(()=>this.day().add({days:1}).toZonedDateTime(this.h.site().timezone).epochMilliseconds);
  readonly instant=linkedSignal<number>(()=>{
    const e=this.h.forecast(),when=this.h.simulationStart();
    if(when!=null && (when===e.best?.time||when===e.sunset))return when;
    return e.best?.time??e.sunset??Temporal.PlainDate.from(e.date).toZonedDateTime(this.h.site().timezone).epochMilliseconds+18*hour;
  });
  readonly frame=computed(()=>lunarFrame(this.instant(),this.h.site()));
  readonly clock=computed(()=>this.time.input(this.instant()).slice(11));
  readonly date=computed(()=>localDate(this.instant(),this.h.site().timezone).toString());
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
  readonly phase=computed(()=>{
    const p=this.frame()?.phase;
    if(p==null)return this.ui.missing;
    return this.l(p<.002||p>.998?'New moon':p<.248?'Waxing crescent':p<.252?'First quarter':
      p<.498?'Waxing gibbous':p<.502?'Full moon':p<.748?'Waning gibbous':p<.752?'Last quarter':'Waning crescent');
  });
  readonly metrics=computed(()=>{
    const f=this.frame(),u=this.ui;
    if(!f)return [];
    const rows=[
      ['Age',u.number(f.age,2,' h')],['Illumination',u.number(f.fraction*100,3,' %')],
      ['Elongation',u.angle(f.elongation,2)],['Altitude',u.angle(f.altitude,2)],
      ['Azimuth',u.angle(f.azimuth,2)],['Width',u.number(f.illuminatedWidth,3,'′')],
      ['Angular diameter',u.number(f.diameter,2,'′')]
    ];
    if(this.h.level()!=='beginner')rows.push(['Tilt',u.angle(f.tilt,2)],['Position angle',u.angle(f.positionAngle,2)]);
    if(this.h.level()==='expert')rows.push(['ARCV',u.angle(f.apparentArc,3)],['|DAZ|',u.angle(f.daz,3)],
      ['Sun',u.angle(f.solarAltitude,3)],['ARCL (geo)',u.angle(f.geoElongation,3)]);
    return rows;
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
  private timer?:number;
  private last=0;
  constructor(){
    this.h.setDate(this.h.date());
    if(this.h.site().city===regions[0].city)this.ref.set(regions[1]);
  }
  window(e:Evening,tz=this.h.site().timezone){
    if(!opportunity(e,this.h.model())||!e.best||e.moonset==null)return '—';
    const fmt=new Intl.DateTimeFormat(this.ui.locale(),{timeStyle:'short',hourCycle:'h23',timeZone:tz});
    return fmt.format(e.best.time)+' – '+fmt.format(e.moonset);
  }
  seek(t:number|null,stop=true){
    if(stop)this.pause();
    if(t==null||!Number.isFinite(t)){this.failed.set(true);return;}
    const date=localDate(t,this.h.site().timezone).toString();
    if(date<'1900-01-01'||date>'2100-12-31'){this.pause();this.failed.set(true);return;}
    this.failed.set(false);
    const e=this.h.forecast();
    const sameEvening=e.sunset!==null&&e.moonset!==null&&e.sunset<=t&&t<=e.moonset;
    if(!sameEvening&&date!==this.h.date())this.h.setDate(date);
    this.instant.set(Math.round(t));
  }
  change(date:string,clock:string){this.seek(atLocal(date,clock,this.h.site().timezone));}
  days(delta:number){this.change(Temporal.PlainDate.from(this.date()).add({days:delta}).toString(),this.clock());}
  step(amount:number){this.seek(this.instant()+amount*minute);}
  play(){
    if(this.playing()){this.pause();return;}
    this.playing.set(true);
    this.last=performance.now();
    this.timer=window.setInterval(()=>{
      const now=performance.now();
      this.seek(this.instant()+Math.round((now-this.last)*this.speed()),false);
      this.last=now;
    },1000);
  }
  pause(){window.clearInterval(this.timer);this.playing.set(false);}
  ngOnDestroy(){this.pause();this.h.simulationStart.set(null);}
}

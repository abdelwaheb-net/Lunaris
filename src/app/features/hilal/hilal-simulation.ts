import { computed, Directive, inject, signal } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { minute } from '../../core/config';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { Evening, localDate, opportunity } from './crescent';
import { atLocal, lunarFrame } from './simulation';

// Both Hilal screens use the same instant and site. Playback belongs to the
// visible screen and stops when Angular destroys it.
@Directive()
export abstract class HilalSimulation {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly time=this.h.time;
  readonly speed=signal(1);
  readonly playing=signal(false);
  readonly failed=signal(false);
  readonly unit=signal(1);
  readonly instant=this.h.simulationTime;
  readonly day=computed(()=>Temporal.PlainDate.from(this.date()));
  readonly start=computed(()=>this.day().toZonedDateTime(this.h.site().timezone).epochMilliseconds);
  readonly end=computed(()=>this.day().add({days:1}).toZonedDateTime(this.h.site().timezone).epochMilliseconds);
  readonly frame=computed(()=>lunarFrame(this.instant(),this.h.site()));
  readonly clock=computed(()=>this.time.input(this.instant()).slice(11));
  readonly date=computed(()=>localDate(this.instant(),this.h.site().timezone).toString());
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
  private timer?:number;
  private last=0;
  constructor(){
    this.h.setDate(this.h.date());
  }
  window(e:Evening,tz=this.h.site().timezone){
    if(!opportunity(e,this.h.model())||!e.best||e.moonset==null)return '—';
    const nextDay=localDate(e.moonset,tz).toString()!==e.date;
    const fmt=new Intl.DateTimeFormat(this.ui.locale(),{timeStyle:'short',dateStyle:nextDay?'short':undefined,
      calendar:'gregory',hourCycle:'h23',timeZone:tz});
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
    const tick=(now:number)=>{
      if(!this.playing())return;
      const elapsed=now-this.last;
      const multiplier=this.speed()*this.unit();
      // At clock speed most frames would display the same second. At high
      // rates update more often while advancing by measured wall time.
      if(elapsed>=(multiplier<60?250:50)){
        this.seek(this.instant()+Math.round(elapsed*multiplier),false);
        this.last=now;
      }
      if(this.playing())this.timer=requestAnimationFrame(tick);
    };
    this.timer=requestAnimationFrame(tick);
  }
  pause(){
    if(this.timer!==undefined)cancelAnimationFrame(this.timer);
    this.playing.set(false);
  }
  ngOnDestroy(){this.pause();}
}

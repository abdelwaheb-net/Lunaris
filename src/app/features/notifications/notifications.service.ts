import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PreferencesService } from '../../core/preferences.service';
import { AstronomicalEventsService } from '../../core/astronomical-events.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { alertTypes, AlertKind, SkyEvent } from '../../models/platform';
import { Location } from '../../models/astronomy.models';
import { getJson, record, Remote, save, stored } from '../../core/remote';
import { config, minute } from '../../core/config';
import { meteorCalendar, meteorSource } from '../../core/meteor-calendar';

@Injectable({providedIn:'root'})
export class NotificationService {
  readonly prefs=inject(PreferencesService);
  readonly time=inject(AstronomicalTimeService);
  private readonly events=inject(AstronomicalEventsService);
  readonly weather=inject(SpaceWeatherService);
  readonly types=Object.keys(alertTypes) as AlertKind[];
  private readonly pins=signal<{site:string;time:number;title:string;campaign?:boolean;link?:string}[]>([]);
  private readonly site=computed(()=>JSON.stringify([this.time.place().latitude,this.time.place().longitude,this.time.place().elevation]));
  pinned(time:number,title:string){
    return this.pins().some(p=>p.site===this.site()&&p.time===time&&p.title===title);
  }
  togglePin(time:number,title:string,campaign=false,link?:string){
    const site=this.site(),selected=this.pinned(time,title);
    const keep=this.pins().filter(p=>p.time>Date.now()&&!(p.site===site&&p.time===time&&p.title===title));
    if(!selected)keep.push({site,time,title,campaign,link});
    this.pins.set(keep);
    save('event-reminders',keep);
  }
  readonly satellite=signal<{place:Location; events:SkyEvent[]} | null>(null);
  readonly meteors=new Remote<SkyEvent[]>();
  readonly meteorConfigured=!!config.meteors;
  readonly meteorSource=meteorSource;
  readonly showerList=computed(()=>this.meteors.data()??meteorCalendar);
  private readonly watchWeather=computed(()=>this.prefs.value().alerts.space);
  private readonly watchMeteors=computed(()=>this.prefs.value().alerts.meteor);
  private readonly dismissed=signal<string[]>([]);
  readonly browser=signal(false);
  readonly permission=signal<string>(this.permissionState());
  private readonly sent=new Set<string>();
  readonly agenda=computed(()=>{
    const enabled=this.prefs.value().alerts;
    const now=this.time.now();
    const bulletins:SkyEvent[]=(this.weather.alerts.data()??[]).map(e=>({
      type:'space',time:e.time,title:'Bulletin NOAA · '+e.title,link:'/meteo'
    }));
    const schedule=this.satellite();
    const passes=schedule && schedule.place===this.time.place() ? schedule.events : [];
    const pins=this.pins().filter(p=>p.site===this.site()&&p.time>now).map((p):SkyEvent=>({
      time:p.time,title:p.title,type:'sky',link:p.campaign===true?'/pilotage':p.link==='/satellites'||p.link==='/defense'?p.link:'/evenements',detail:'Rappel personnel'
    }));
    return [...this.events.upcoming(),...passes,...this.showerList(),...bulletins]
      .filter(e=>enabled[e.type] && !pins.some(p=>p.time===e.time&&p.title===e.title) && (e.type==='space'?e.time<=now && now-e.time<60*minute:e.time>now))
      .concat(pins)
      .sort((a,b)=>a.time-b.time);
  });
  readonly due=computed(()=>this.agenda().filter(e=>e.time-this.time.now()<=this.prefs.value().lead*minute &&
    !this.dismissed().includes(this.key(e))));
  private permissionState(){return typeof Notification==='undefined'?'indisponible':Notification.permission;}
  private key(e:SkyEvent){
    const site=this.time.place();
    return [site.latitude,site.longitude,e.title,e.time].join('/');
  }
  constructor(){
    const saved=stored('event-reminders');
    if(Array.isArray(saved))this.pins.set(saved.filter(p=>record(p)&&typeof p['site']==='string' &&
      typeof p['time']==='number' && p['time']>Date.now() && typeof p['title']==='string'));
    const muted=stored('dismissed');
    if(Array.isArray(muted))this.dismissed.set(muted.filter(v=>typeof v==='string').slice(-100));
    effect(clear=>{
      if(this.watchWeather()){
        untracked(()=>this.weather.refresh('alerts'));
        const interval=window.setInterval(()=>this.weather.refresh('alerts'),15*minute);
        clear(()=>clearInterval(interval));
      }
    });
    effect(clear=>{
      if(this.watchMeteors() && config.meteors){
        const url=config.meteors;
        clear(()=>this.meteors.clear());
        void this.meteors.load(async signal=>{
          const data=await getJson(url,signal);
          if(!Array.isArray(data))throw new Error();
          return data.map((item:unknown):SkyEvent=>{
            if(!record(item)||typeof item['name']!=='string'||typeof item['peakUtc']!=='string'||
              !item['peakUtc'].endsWith('Z')||!Number.isFinite(Date.parse(item['peakUtc']))||typeof item['source']!=='string')throw new Error();
            return {title:item['name'],time:Date.parse(item['peakUtc']),type:'meteor',link:'/ciel',detail:item['source']};
          });
        });
      }
    });
    effect(()=>{
      if(!this.browser())return;
      for(const e of this.due()){
        const tag=this.key(e);
        if(this.sent.has(tag))continue;
        try {
          new Notification(e.title,{body:this.time.place().city+' · '+this.time.format(e.time,'stamp'),tag});
          this.sent.add(tag);
        } catch {
          this.browser.set(false);
          this.permission.set('Notification système indisponible');
          break;
        }
      }
    });
  }
  toggle(key:AlertKind){
    const alerts=this.prefs.value().alerts;
    this.prefs.patch({alerts:{...alerts,[key]:!alerts[key]}});
  }
  dismiss(e:SkyEvent) {
    this.dismissed.update(values=>[...values,this.key(e)].slice(-100));
    save('dismissed',this.dismissed());
  }
  async enable(){
    if(this.browser()){this.browser.set(false);return;}
    if(typeof Notification==='undefined')return;
    try {
      const result=await Notification.requestPermission();
      this.permission.set(result);
      this.browser.set(result==='granted');
    } catch {this.permission.set('Autorisation indisponible');}
  }
}

import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Body, Illumination } from 'astronomy-engine';
import { config, hour, minute } from './config';
import { direction } from './ephemeris';
import { EphemerisService } from './luminaries.service';
import { PreferencesService } from './preferences.service';
import { planets } from './planetary-calculations.service';
import { Remote, getJson, record, numeric } from './remote';
import { ScientificRecord, timestamp } from './science-data';

export interface WeatherPoint {cloud:number|null; humidity:number|null; visibility:number|null}
export interface Criterion {label:string; value:number; detail:string}
export interface Session {
  time:number; altitude:number; azimuth:number; moon:number; light:number; sun:number;
  criteria:Criterion[]; score:number|null; forecast?:ScientificRecord<WeatherPoint>;
}
export const targets=[...planets,{id:Body.Moon,name:'Lune'}] as const;
const clamp=(v:number)=>Math.max(0,Math.min(v,1));
const range=(v:unknown,min:number,max:number)=>{
  const n=numeric(v);return n!==null && n>=min && n<=max?n:null;
};

@Injectable({providedIn:'root'})
export class SkyForecastService {
  private readonly clock=inject(EphemerisService).time;
  readonly forecast=new Remote<ScientificRecord<WeatherPoint>[]>('weather');
  readonly brightness=new Remote<ScientificRecord<number>>();
  readonly hasMeter=!!config.darkness;
  constructor(){
    effect(()=>{this.clock.place();this.forecast.clear();this.brightness.clear();});
  }
  private params(){
    const {latitude,longitude}=this.clock.place();
    return new URLSearchParams({latitude:latitude.toFixed(4),longitude:longitude.toFixed(4)});
  }
  refresh(){
    void this.forecast.load(signal=>this.hourly(signal));
  }
  async hourly(signal: AbortSignal, days=3): Promise<ScientificRecord<WeatherPoint>[]> {
    const q=this.params();
    q.set('hourly','cloud_cover,relative_humidity_2m,visibility');
    q.set('forecast_days',String(days));q.set('timeformat','unixtime');

      const data=await getJson(config.weather+'?'+q,signal);
      if(!record(data)||!record(data['hourly']))throw new Error();
      const table=data['hourly'], times=table['time'];
      if(!Array.isArray(times))throw new Error();
      return times.flatMap((t:unknown,i:number):ScientificRecord<WeatherPoint>[]=>{
        const get=(key:string)=>Array.isArray(table[key])?table[key][i]:null;
        const cloud=range(get('cloud_cover'),0,100), humidity=range(get('relative_humidity_2m'),0,100);
        const visibility=range(get('visibility'),0,Infinity);
        if(typeof t!=='number'||!Number.isFinite(t)||(cloud===null&&humidity===null&&visibility===null))return [];
        return [{source:'Open-Meteo',instant:t*1000,kind:'forecast',unit:'%, %, m',precision:'horaire',
          value:{cloud,humidity,visibility}}];
      });
  }
  measure(){
    if(!config.darkness)return;
    const url=config.darkness+'?'+this.params();
    void this.brightness.load(async signal=>{
      const data=await getJson(url,signal);
      if(!record(data)||typeof data['source']!=='string'||!data['source'].trim())throw new Error();
      const instant=timestamp(data['observedAt']),value=numeric(data['magPerArcsec2']);
      if(value===null||instant===null||instant>Date.now())throw new Error();
      return {source:data['source'],instant,kind:'reading',value,unit:'mag/arcsec²',precision:'selon la source'};
    });
  }
}

@Injectable({providedIn:'root'})
export class ObservationQualityEngine {
  score(target:Body,alt:number,moon:number,light:number,cloud:number|null,brightness:number|null) {
    const criteria:Criterion[]=[{label:'Hauteur',value:clamp(Math.sin(alt*Math.PI/180)),detail:alt.toFixed(1)+'°'}];
    if(target!==Body.Moon)criteria.push({label:'Lumière lunaire',
      value:1-light*clamp(Math.sin(moon*Math.PI/180)),detail:(light*100).toFixed(0)+' % à '+moon.toFixed(0)+'°'});
    if(cloud!==null)criteria.push({label:'Ciel dégagé',value:1-cloud/100,detail:cloud+' % de nuages'});
    if(brightness!==null && target!==Body.Moon)criteria.push({label:'Noirceur du site',
      value:clamp((brightness-18)/4),detail:brightness+' mag/arcsec²'});
    return {criteria,score:Math.round(100*criteria.reduce((s,c)=>s+c.value,0)/criteria.length)};
  }
}

@Injectable({providedIn:'root'})
export class VisibilityCalculator {
  readonly core=inject(EphemerisService);
  private readonly prefs=inject(PreferencesService);
  readonly samples=computed(()=>{
    const start=Math.ceil(this.core.time.minute()/(10*minute))*10*minute,site=this.core.site();
    const min=this.prefs.value().darkness;
    const times=[];
    for(let t=start;t<start+24*hour;t+=10*minute) {
      const sun=direction(Body.Sun,t,site,false).altitude;
      if(sun>min)continue;
      times.push({time:t,sun,moon:direction(Body.Moon,t,site).altitude,light:Illumination(Body.Moon,new Date(t)).phase_fraction});
    }
    return times;
  });
  slots(target:Body){
    const site=this.core.site(),min=this.prefs.value().minAltitude;
    return this.samples().flatMap(sample=>{
      const pos=direction(target,sample.time,site);
      return pos.altitude>=min?[{...sample,...pos}]:[];
    });
  }
}

@Injectable({providedIn:'root'})
export class ObservationPlanner {
  readonly visibility=inject(VisibilityCalculator);
  readonly feeds=inject(SkyForecastService);
  private readonly quality=inject(ObservationQualityEngine);
  readonly target=signal<Body>(Body.Jupiter);
  readonly name=computed(()=>targets.find(t=>t.id===this.target())?.name);
  readonly time=this.visibility.core.time;
  readonly sessions=computed<Session[]>(()=>{
    const target=this.target(),forecast=this.feeds.forecast.data(),meter=this.feeds.brightness.data();
    return this.visibility.slots(target).map(slot=>{
      const weather=forecast?.find(w=>Math.abs(w.instant-slot.time)<=hour/2);
      const reading=meter && Math.abs(meter.instant-slot.time)<=hour?meter.value:null;
      const result=this.quality.score(target,slot.altitude,slot.moon,slot.light,weather?.value.cloud??null,reading);
      return {...slot,...result,forecast:weather};
    });
  });
  readonly windows=computed(()=>{
    const result:{start:number;end:number;best:Session}[]=[];
    for(const slot of this.sessions()){
      const last=result.at(-1);
      if(!last||slot.time-last.end>10*minute)result.push({start:slot.time,end:slot.time,best:slot});
      else {
        last.end=slot.time;
        if((slot.score??0)>(last.best.score??0))last.best=slot;
      }
    }
    return result;
  });
  readonly best=computed(()=>this.windows().map(w=>w.best).sort((a,b)=>(b.score??0)-(a.score??0))[0]);
  readonly recommendation=computed(()=>{
    const best=this.best();
    if(!best)return 'Élargissez les seuils ou changez de cible.';
    const weak=[...best.criteria].sort((a,b)=>a.value-b.value)[0];
    return 'Critère le moins favorable · '+weak.label+' ('+weak.detail+'). '+
      (!best.forecast?'Consultez les prévisions avant de partir.':
        weak.label==='Ciel dégagé'?'Comparez les nuages sur les sites favoris.':'Vérifiez le dégagement vers l’azimut '+best.azimuth.toFixed(0)+'°.');
  });
}

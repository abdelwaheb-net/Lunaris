import { Injectable, computed, inject, signal } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { validPlace } from '../../../core/location.service';
import { record, save, stored } from '../../../core/remote';
import { models, ratings } from '../visibility-models';
import { Forecast, HilalForecastService } from './hilal-forecast.service';
import { siteId } from './hilal-intelligence.service';

const key='hilal.forecasts.v13';
export const identity=(a:Forecast)=>[siteId(a.site),a.evening.date,a.model,a.mode,a.level,a.instant].join('|');
function readable(v:unknown):v is Forecast{
  if(!record(v)||!validPlace(v['site'])||!record(v['evening']))return false;
  const a=v as unknown as Forecast,e=a.evening;
  if(!models.includes(a.model)||![0,1,2,3].includes(a.mode)||!['beginner','intermediate','expert'].includes(a.level)||
    !Number.isSafeInteger(a.instant)||!Number.isSafeInteger(e.calculated)||!/^\d{4}-\d\d-\d\d$/.test(e.date)||
    e.date<'1900-01-01'||e.date>'2100-12-31')return false;
  try{
    Temporal.Instant.fromEpochMilliseconds(a.instant);
    Temporal.PlainDate.from(e.date,{overflow:'reject'});
    return [e.age,e.lag,e.moonset,e.sunset,e.conjunction,e.nextNew].every(x=>x===null||Number.isFinite(x))&&
      [e.dusk,e.best].every(g=>g===null||!!g&&[g.time,g.altitude,g.elongation,g.width,g.azimuth].every(Number.isFinite))&&
      models.every(m=>ratings.includes(e.results[m].rating));
  }catch{return false;}
}
@Injectable({providedIn:'root'})
export class HilalAnalysisHistoryService{
  readonly forecast=inject(HilalForecastService);
  readonly key=identity;
  private readonly data=stored(key);
  readonly favorites=signal<Forecast[]>(Array.isArray(this.data)?this.data.filter(readable).slice(0,48):[]);
  readonly recent=signal<Forecast[]>([]);
  readonly temporary=signal(false);
  readonly list=computed(()=>[...this.favorites(),...this.recent().filter(a=>!this.saved(a))]);
  readonly reference=signal<Forecast|null>(null);
  remember(item:Forecast){
    this.recent.update(rows=>[item,...rows.filter(r=>identity(r)!==identity(item))].slice(0,32));
  }
  saved(item:Forecast){return this.favorites().some(a=>identity(a)===identity(item));}
  toggle(item:Forecast){
    const others=this.favorites().filter(a=>identity(a)!==identity(item));
    if(!this.saved(item)&&others.length>=48)return;
    const next=this.saved(item)?others:[item,...others];
    this.favorites.set(next);this.temporary.set(!save(key,next));
  }
  alternate(date:string){
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<'1900-01-01'||date>'2100-12-31')return;
    const a=this.forecast.card();
    const other=this.forecast.engine.analyze(a.site,date);
    this.reference.set({...a,...other,instant:other.evening.best?.time??other.evening.sunset??
      Temporal.PlainDate.from(date).toZonedDateTime(a.site.timezone).epochMilliseconds});
  }
}

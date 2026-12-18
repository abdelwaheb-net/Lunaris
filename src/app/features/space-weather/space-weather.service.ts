import { Injectable, computed, inject } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { config, dayMs, hour, minute } from '../../core/config';
import { Remote, getJson, numeric, record } from '../../core/remote';

interface Sample { time:number; value:number }
export interface Bulletin { time:number; title:string; detail:string }
function timestamp(raw:unknown) {
  if (typeof raw!=='string') return NaN;
  const iso=raw.trim().replace(' ','T');
  return Date.parse(/(Z|[+-]\d\d:\d\d)$/.test(iso)?iso:iso+'Z');
}
function rows(data:unknown) {
  if (!Array.isArray(data)) throw new Error();
  const header:unknown = data[0];
  return Array.isArray(header) ? data.slice(1).map(row=>
    Object.fromEntries(header.map((k,i)=>[String(k),row[i]])) as Record<string,unknown>) : data.filter(record);
}

@Injectable({providedIn:'root'})
export class SpaceWeatherService {
  private readonly clock=inject(AstronomicalTimeService);
  readonly kp=new Remote<Sample[]>('kp');
  readonly alerts=new Remote<Bulletin[]>('alerts');
  readonly flares=new Remote<Bulletin[]>('flares');
  readonly cme=new Remote<Bulletin[]>('cme');
  readonly latest=computed(()=>this.kp.data()?.at(-1));
  readonly stale=computed(()=>this.clock.minute()-(this.latest()?.time ?? 0)>6*hour);

  refreshKp(force=false) {
    if (!force && (Date.now()-this.kp.fetched()<10*minute || this.kp.status()==='loading')) return;
    void this.kp.load(async signal=>{
      const source=rows(await getJson(config.noaa+'/products/noaa-planetary-k-index.json',signal));
      const list:Sample[]=[];
      for (const row of source) {
        const time=timestamp(row['time_tag']);
        const value=numeric(row['Kp'] ?? row['kp'] ?? row['estimated_kp']);
        if (value!==null && value>=0 && value<=9 && Number.isFinite(time)) list.push({time,value});
      }
      if (source.length && !list.length) throw new Error();
      return list.sort((a,b)=>a.time-b.time);
    });
  }
  refresh(which:'alerts'|'flares'|'cme') {
    if(this[which].status()==='loading'||Date.now()-this[which].fetched()<minute)return;
    const utc=(ms:number)=>new Date(ms).toISOString().slice(0,10);
    const urls={
      alerts:config.noaa+'/products/alerts.json',
      flares:config.noaa+'/json/goes/primary/xray-flares-7-day.json',
      cme:config.donki+'?startDate='+utc(Date.now()-7*dayMs)+'&endDate='+utc(Date.now())
    };
    void this[which].load(async signal=>{
      const source=rows(await getJson(urls[which],signal));
      const events:Bulletin[]=[];
      for (const row of source) {
        const time=timestamp(row['issue_datetime'] ?? row['max_time'] ?? row['startTime'] ?? row['time_tag']);
        const title=row['product_id'] ?? row['max_class'] ?? row['current_class'] ?? row['activityID'];
        if (!Number.isFinite(time) || typeof title!=='string') continue;
        const detail=row['message'] ?? row['note'] ?? row['sourceLocation'] ?? '';
        events.push({time,title,detail:typeof detail==='string'? detail : ''});
      }
      if (source.length && !events.length) throw new Error();
      return events.sort((a,b)=>b.time-a.time);
    });
  }
}

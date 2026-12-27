import { Injectable, computed, inject } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { dayMs } from '../../core/config';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { Evening, eveningsAfter, localDate, newMoon, opportunity } from './crescent';
import { regions } from './regions';
import { Model, zone } from './visibility-models';

const civil = new Intl.DateTimeFormat('en-GB-u-ca-islamic-civil-nu-latn',{
  year:'numeric',month:'numeric',day:'numeric',timeZone:'UTC'
});
function hijri(time:number) {
  const parts=civil.formatToParts(time);
  const get=(type:string)=>Number(parts.find(p=>p.type===type)?.value);
  return {year:get('year'),month:get('month'),day:get('day')};
}

function summarize(rows:Evening[],model:Model) {
  const first=rows.find(e=>opportunity(e,model));
  const unaided=rows.find(e=>zone(e.results[model].rating)==='favorable');
  const start=(e:Evening)=>Temporal.PlainDate.from(e.date).add({days:1}).toString();
  const dates=[...new Set([first,unaided].flatMap(e=>e?[start(e)]:[]))];
  return {first,unaided,dates};
}

@Injectable()
export class HijriCalendarService {
  private readonly h=inject(CrescentVisibilityService);
  readonly selected=computed(()=>Temporal.PlainDate.from(this.h.date()));
  readonly year=computed(()=>hijri(Date.parse(this.h.date()+'T12:00:00Z')).year);
  // Islamic civil is used ONLY to identify a lunation and label the reference grid.
  // Four days into a lunation avoids ambiguities around the civil month's boundary.
  readonly months=computed(()=>{
    const year=this.year(), place=this.h.site();
    const anchor=Date.parse(this.h.date()+'T12:00:00Z');
    const month=hijri(anchor).month;
    let cursor=anchor-(month*30+10)*dayMs;
    const items=[];
    for(let i=0;i<16;i++){
      const conjunction=newMoon(cursor);
      if(conjunction==null)break;
      cursor=conjunction+dayMs;
      const id=hijri(conjunction+4*dayMs);
      if(id.year>year)break;
      if(id.year!==year)continue;
      items.push({month:id.month,conjunction,rows:eveningsAfter(conjunction,place)});
    }
    return items;
  });
  readonly estimates=computed(()=>this.months().map(item=>({...item,...summarize(item.rows,this.h.model())})));
  readonly days=computed(()=>{
    const date=this.selected().with({day:1});
    const start=date.subtract({days:date.dayOfWeek-1});
    return Array.from({length:42},(_,i)=>{
      const d=start.add({days:i}),iso=d.toString();
      const ref=hijri(Date.parse(iso+'T12:00:00Z'));
      return {iso,day:d.day,muted:date.month!==d.month,ref};
    });
  });
  readonly conjunctions=computed(()=>{
    const days=this.days(), timezone=this.h.site().timezone;
    const start=Temporal.PlainDate.from(days[0].iso).toZonedDateTime(timezone).epochMilliseconds;
    const first=newMoon(start), second=first==null?null:newMoon(first+dayMs);
    return [first,second].flatMap(time=>time==null?[]:[localDate(time,timezone).toString()]);
  });
  regional(conjunction:number){
    return regions.map(site=>({site,...summarize(eveningsAfter(conjunction,site),this.h.model())}));
  }
}

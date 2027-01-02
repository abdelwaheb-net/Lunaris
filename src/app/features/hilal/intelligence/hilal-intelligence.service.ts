import { Injectable, computed, inject } from '@angular/core';
import { Location } from '../../../models/astronomy.models';
import { Evening, evening, localDate } from '../crescent';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { AtlasService } from '../atlas.service';
import { VisibilityComparisonService } from './visibility-comparison.service';

export interface Analysis {site:Location; evening:Evening}
export const siteId=(p:Location)=>[p.latitude,p.longitude,p.elevation??0,p.timezone].join('/');
@Injectable({providedIn:'root'})
export class HilalIntelligenceService {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly atlas=inject(AtlasService);
  readonly comparison=inject(VisibilityComparisonService);
  readonly current=computed<Analysis>(()=>({site:this.h.site(),evening:this.h.forecast()}));
  readonly assessment=computed(()=>this.comparison.compare(this.current().evening));
  private readonly cache=new Map<string,Evening>();
  analyze(site:Location,date:string):Analysis{
    const key=date+'/'+siteId(site);
    let value=this.cache.get(key);
    if(!value){
      value=evening(date,site);
      if(this.cache.size>=192)this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key,value);
    }
    return {site,evening:value};
  }
  use(item:Analysis,instant?:number){
    if(!this.atlas.select(item.site))return;
    this.h.setDate(item.evening.date);
    if(instant!=null)this.h.simulationTime.set(instant);
    else this.h.prepareSimulation();
  }
  clock(a:Analysis,at:number|null|undefined,full=false){
    if(at==null)return '—';
    const zone=a.site.timezone;
    const other=localDate(at,zone).toString()!==a.evening.date;
    return new Intl.DateTimeFormat(this.ui.locale(),{timeZone:zone,calendar:'gregory',hourCycle:'h23',
      dateStyle:full||other?'medium':undefined,timeStyle:full?'medium':'short'}).format(at);
  }
}

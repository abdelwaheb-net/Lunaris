import { Injectable, computed, inject, signal } from '@angular/core';
import { GlobalCityComparisonService } from '../intelligence/global-city-comparison.service';
import { HilalHorizonService } from './hilal-horizon.service';

@Injectable({providedIn:'root'})
export class ObservationSiteService{
  readonly cities=inject(GlobalCityComparisonService);
  readonly horizon=inject(HilalHorizonService);
  readonly suggested=signal(false);
  private readonly items=computed(()=>this.cities.entries().map(entry=>{
    const p=this.horizon.profiles.build(entry.site);
    return {entry,p,sunset:this.horizon.visibility.at(p,entry.evening.dusk)?.moon,
      best:this.horizon.visibility.at(p,entry.evening.best)?.moon};
  }));
  readonly sunsetBySite=computed(()=>new Map(this.items().map(r=>[this.cities.id(r.entry.site),r.sunset] as const)));
  readonly rows=computed(()=>{
    const best=this.suggested();
    return this.items().map(item=>{
      const view=best?item.best:item.sunset;
      return {...item,view,time:best?item.entry.evening.best?.time:item.entry.evening.sunset,
        margin:view?.complete?view.clearance:null};
    }).sort((a,b)=>(b.margin??-Infinity)-(a.margin??-Infinity));
  });
  readonly leader=computed(()=>this.rows().find(r=>r.margin!==null&&r.margin>0&&
    this.cities.engine.comparison.compare(r.entry.evening).rows.some(v=>v.model===this.cities.h.model()&&
      v.margin&&['excellent','good','possible','hard'].includes(v.verdict.rating))));
}

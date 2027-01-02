import { Injectable, computed, inject, signal } from '@angular/core';
import { Location } from '../../../models/astronomy.models';
import { City, validPlace } from '../../../core/location.service';
import { stored, save } from '../../../core/remote';
import { regions } from '../regions';
import { ratings } from '../visibility-models';
import { Analysis, HilalIntelligenceService, siteId } from './hilal-intelligence.service';

const criteria=['Visibility','Altitude','Elongation','Setting interval','Age','Width','City'] as const;
type Criterion=typeof criteria[number];
const key='hilal.comparison.v13';
@Injectable({providedIn:'root'})
export class GlobalCityComparisonService{
  readonly engine=inject(HilalIntelligenceService);
  readonly h=this.engine.h;
  readonly atlas=this.engine.atlas;
  readonly ui=this.engine.ui;
  readonly id=siteId;
  readonly criteria=criteria;
  readonly order=signal<Criterion>('Visibility');
  readonly reversed=signal(false);
  readonly temporary=signal(false);
  private readonly initial=stored(key);
  readonly selection=signal<Location[]>(Array.isArray(this.initial)?this.initial.filter(validPlace).slice(0,24):
    [this.h.site(),...regions.filter(r=>siteId(r)!==siteId(this.h.site()))]);
  readonly pinned=computed(()=>this.includes(this.h.site()));
  readonly entries=computed(()=>this.selection().map(p=>this.engine.analyze(p,this.h.date())));
  readonly rows=computed(()=>{
    const criterion=this.order(),model=this.h.model(),factor=this.reversed()?-1:1;
    const numeric=({evening:e}:Analysis)=>{
      switch(criterion){
        case 'Age':return e.age;
        case 'Width':return e.dusk?.width;
        case 'Setting interval':return e.lag;
        case 'Elongation':return e.dusk?.elongation;
        case 'Altitude':return e.dusk?.altitude;
        default:return e.results[model].rating==='unknown'?null:-ratings.indexOf(e.results[model].rating);
      }
    };
    return this.entries().slice().sort((a,b)=>{
      if(criterion==='City')return factor*a.site.city.localeCompare(b.site.city,this.ui.locale());
      const x=numeric(a),y=numeric(b);
      if(x==null||y==null)return x==null?y==null?0:1:-1;
      return factor*(y-x);
    });
  });
  readonly leaders=computed(()=>{
    const model=this.h.model();
    const options=this.entries().filter(a=>['excellent','good','possible','hard'].includes(a.evening.results[model].rating));
    return options.filter(a=>!options.some(b=>ratings.indexOf(b.evening.results[model].rating)<ratings.indexOf(a.evening.results[model].rating)));
  });
  sort(key:string){
    const found=criteria.find(c=>c===key);
    if(found){this.order.set(found);this.reversed.set(false);}
  }
  includes(p:Location){return this.selection().some(v=>siteId(v)===siteId(p));}
  add(p:Location|City){
    if(!validPlace(p)||this.includes(p)||this.selection().length>=24)return;
    this.commit([...this.selection(),p]);
  }
  remove(p:Location){this.commit(this.selection().filter(item=>siteId(item)!==siteId(p)));}
  private commit(list:Location[]){this.selection.set(list);this.temporary.set(!save(key,list));}
}

import { Injectable, computed, inject } from '@angular/core';
import { viewingMethod } from '../visibility-models';
import { HilalForecastService } from './hilal-forecast.service';
import { canClassify } from './visibility-comparison.service';

@Injectable({providedIn:'root'})
export class HilalExplanationService {
  readonly forecast=inject(HilalForecastService);
  readonly engine=this.forecast.engine;
  readonly ui=this.engine.ui;
  readonly l=this.ui.label;
  readonly story=computed(()=>{
    const {evening:e,model,level,mode}=this.forecast.card();
    const h=this.engine.h,u=this.ui,l=this.l,d=e.dusk;
    const assessment=this.engine.assessment(),rating=e.results[model].rating;
    const row=assessment.rows.find(v=>v.model===model)!;
    const positive:string[]=[],negative:string[]=[],context:string[]=[];
    if(e.reason!==null)negative.push(h.reasonFor(e,model));
    if(d&&e.lag!=null&&e.reason!=='before'&&e.reason!=='outside'&&e.reason!=='missing'){
      if(e.lag>0)positive.push(l('The Moon sets later than the Sun.')+' '+u.number(e.lag,1,' min'));
      if(e.lag<=0&&e.reason!=='set')negative.push(l('The Moon has already set.'));
    }
    // Relate the two measured quantities to Istanbul's actual conditions alone.
    if(d&&canClassify(e)){
      const high=d.altitude>=5,wide=d.geoElongation>=8;
      (high?positive:negative).push(l(high?'Height threshold met':'The Moon is low on the horizon.')+
        ' · Istanbul · '+u.angle(d.altitude,3)+(high?' ≥ ':' < ')+'5°');
      (wide?positive:negative).push(l(wide?'Separation threshold met':'The Moon is close to the Sun.')+
        ' · Istanbul · '+u.angle(d.geoElongation,3)+(wide?' ≥ ':' < ')+'8°');
    }
    if(row.margin&&model!=='Istanbul'){
      const method=viewingMethod(rating);
      const line=model+' · '+h.explanation(model,e);
      if(method==='unaided')positive.push(line);
      else if(method==='below'||method==='optics')negative.push(line);
      else context.push(line);
    }
    if(level!=='beginner'){
      context.push(l('Age')+' '+u.number(e.age,2,' h')+' · '+l('Elongation')+' '+u.angle(d?.elongation,2)
        +' · '+l('Altitude')+' '+u.angle(d?.altitude,2)+' · '+l('Setting interval')+' '+u.number(e.lag,2,' min')
        +' · '+l('Width')+' '+u.number(d?.width,4,'′'));
      context.push(...this.engine.comparison.inputs(e,model));
    }
    if(level==='expert'&&row.margin)context.push('Δ'+row.margin.variable+' = '+u.angle(row.margin.delta,5)+' · '+l('Boundary distance'));
    if(assessment.split)context.push(l('Models disagree on visibility conditions.'));
    if(assessment.thresholdSplit)context.push(l('Istanbul differs on visibility.'));
    if(assessment.close.length)context.push(l('Near a boundary')+' · '+assessment.close.join(' / '));
    const method=viewingMethod(rating);
    const advice=mode===3?l('No camera prediction'):!row.margin||model==='Istanbul'||method==='below'?'':
      mode===0&&method==='optics'?l('Optical aid likely needed.'):mode===1?l('Stabilize binoculars'):mode===2?l('Start at low power'):l('Open horizon');
    return {positive,negative,context,advice,conclusion:canClassify(e)?h.explanation(model,e):h.reasonFor(e,model)};
  });
}

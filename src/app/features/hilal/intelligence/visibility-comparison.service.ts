import { Injectable, inject } from '@angular/core';
import { Evening } from '../crescent';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { Model, models, odehBounds, references, viewingMethod, yallopBounds, istanbulMinimum } from '../visibility-models';

// Perturb one angular input, holding W and |DAZ| fixed. This is a sensitivity
// scale for reading a boundary, never a measurement error or a probability.
export const sensitivityDeg=.1;
export function canClassify(e:Evening){
  return e.reason===null||e.reason==='noMoon';
}
function nearest(value:number,limits:readonly number[]){
  return limits.reduce((a,b)=>Math.abs(value-a)<=Math.abs(value-b)?a:b);
}
export function boundary(e:Evening,m:Model){
  const v=e.results[m],d=e.dusk;
  if(!d||!canClassify(e)||v.rating==='unknown')return null;
  if(m==='Yallop'||m==='Odeh'){
    if(v.score==null||!e.best)return null;
    const cut=nearest(v.score,m==='Yallop'?yallopBounds:odehBounds);
    return {variable:'ARCV',threshold:cut,delta:(v.score-cut)*(m==='Yallop'?10:1)};
  }
  if(m==='SAAO'){
    if(!v.limits)return null;
    const cut=nearest(d.lowerLimb,v.limits);
    return {variable:'DALT',threshold:cut,delta:d.lowerLimb-cut};
  }
  const a=d.geoElongation-istanbulMinimum.elongation,b=d.altitude-istanbulMinimum.altitude;
  return a<b?{variable:'ARCL',threshold:istanbulMinimum.elongation,delta:a}:
    {variable:'h☾',threshold:istanbulMinimum.altitude,delta:b};
}
export function compareEvening(e:Evening){
  const rows=models.map(model=>{
    const verdict=e.results[model],margin=boundary(e,model);
    const at=model==='Yallop'||model==='Odeh'?e.best?.time:e.sunset;
    return {model,verdict,at,margin,source:references[model],sensitive:margin!==null&&Math.abs(margin.delta)<=sensitivityDeg,
      method:margin&&model!=='Istanbul'?viewingMethod(verdict.rating):null};
  });
  const methods=rows.flatMap(row=>row.method?[row.method]:[]);
  const split=new Set(methods).size>1;
  // Istanbul gives a yes/no threshold. It cannot break a tie about optical aid.
  const local=rows.find(row=>row.model==='Istanbul');
  const thresholdSplit=!!local?.margin&&methods.some(method=>(method!=='below')!==(local.verdict.rating==='possible'));
  const close=rows.filter(row=>row.sensitive).map(row=>row.model);
  const confidence=methods.length<2?'Insufficient data':split||thresholdSplit||close.length?'Low':
    methods.length===3&&local?.margin?'Consistent':'Partial coverage';
  return {rows,split,thresholdSplit,close,confidence,compared:methods.length};
}
export type Comparison=ReturnType<typeof compareEvening>;
@Injectable({providedIn:'root'})
export class VisibilityComparisonService {
  private readonly h=inject(CrescentVisibilityService);
  readonly compare=compareEvening;
  inputs(e:Evening,model:Model):string[]{
    const b=e.best,s=e.dusk,u=this.h.ui,r=e.results[model];
    if(!canClassify(e))return [];
    switch(model){
      case 'Yallop':return b?['ARCVᵍ '+u.angle(b.geoArc,3),'W′ '+u.number(b.yallopWidth,4,'′'),'q '+u.number(r.score,5)]:[];
      case 'Odeh':return b?['ARCVᵗ '+u.angle(b.airlessArc,3),'W '+u.number(b.width,4,'′'),'V '+u.number(r.score,5)]:[];
      case 'SAAO':return s?['DALT '+u.angle(s.lowerLimb,3),'|DAZ| '+u.angle(s.daz,3),
        r.limits?r.limits.map(x=>u.angle(x,3)).join(' / '):'|DAZ| > 21°']:[];
      case 'Istanbul':return s?['ARCLᵍ '+u.angle(s.geoElongation,3)+' / 8°','h☾ '+u.angle(s.altitude,3)+' / 5°']:[];
    }
  }
  result(e:Evening,model:Model){
    if(!canClassify(e))return this.h.ui.label('Outside window');
    const v=e.results[model];
    if(model==='Istanbul'&&v.rating!=='unknown')return this.h.explanation(model,e);
    return [v.code,this.h.rating(v.rating)].filter(Boolean).join(' · ');
  }
}

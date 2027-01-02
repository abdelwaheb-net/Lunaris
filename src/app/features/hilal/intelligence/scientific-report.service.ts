import { Injectable, computed, inject } from '@angular/core';
import { HilalForecastService } from './hilal-forecast.service';
import { Analysis } from './hilal-intelligence.service';
import { Geometry } from '../visibility-models';
import { Evening } from '../crescent';

export const disclaimer='A prediction does not confirm a sighting. Only the relevant authorities officially announce the start of a month.';
export const series=['Altitude','Setting interval','Elongation','Age','Width','Azimuth'] as const;
export type Metric=typeof series[number];
export function measure(e:Evening,key:Metric){
  switch(key){
    case 'Altitude':return e.dusk?.altitude;
    case 'Setting interval':return e.lag;
    case 'Elongation':return e.dusk?.elongation;
    case 'Age':return e.age;
    case 'Width':return e.dusk?.width;
    case 'Azimuth':return e.dusk?.azimuth;
  }
}
@Injectable({providedIn:'root'})
export class ScientificReportService{
  readonly forecast=inject(HilalForecastService);
  readonly engine=this.forecast.engine;
  readonly ui=this.forecast.ui;
  readonly l=this.ui.label;
  readonly disclaimer=disclaimer;
  readonly series=series;
  readonly report=computed(()=>{
    const a=this.forecast.card(),e=a.evening;
    return {a,e,calculated:this.engine.clock(a,e.calculated,true),times:this.times(a),
      coordinates:this.coordinates(a),dusk:this.geometry(e.dusk),best:this.geometry(e.best)};
  });
  times(a:Analysis){
    const e=a.evening;
    return [[this.l('Conjunction'),e.conjunction],[this.ui.sunset,e.sunset],[this.l('Suggested time'),e.best?.time],
      [this.ui.moonset,e.moonset],[this.l('Next new moon'),e.nextNew]].map(([label,instant])=>{
        const t=typeof instant==='number'?instant:null;
        return {label,local:this.engine.clock(a,t,true),utc:t==null?'—':new Date(t).toISOString().slice(0,19).replace('T',' ')};
      });
  }
  coordinates(a:Analysis){
    const p=a.site,u=this.ui;
    return [u.angle(p.latitude,5),u.angle(p.longitude,5),p.elevation==null?this.l('Calculation height')+' 0 m':u.number(p.elevation,1,' m')].join(' · ');
  }
  geometry(g:Geometry|null){
    const u=this.ui;
    return [
      ['h☉ · '+this.l('Sun'),u.angle(g?.sunAltitude,3)],['Az☉',u.angle(g?.sunAzimuth,3)],
      ['h☾ · '+this.l('Moon'),u.angle(g?.altitude,3)],['Az☾',u.angle(g?.azimuth,3)],
      ['h₀ ☾',u.angle(g?.airlessAltitude,3)],['|DAZ|',u.angle(g?.daz,3)],
      ['ARCLᵍ',u.angle(g?.geoElongation,3)],['ARCLᵗ',u.angle(g?.airlessElongation,3)],
      ['ARCVᵍ',u.angle(g?.geoArc,3)],['ARCVᵗ',u.angle(g?.airlessArc,3)],
      ['W′ · Yallop',u.number(g?.yallopWidth,4,'′')],['W · Odeh',u.number(g?.width,4,'′')],
      ['DALT · SAAO',u.angle(g?.lowerLimb,3)],['ARCL · '+this.l('apparent'),u.angle(g?.elongation,3)]
    ];
  }
  value(a:Analysis,key:Metric){return this.fmt(measure(a.evening,key),key);}
  fmt(n:number|null|undefined,key:Metric){
    return this.ui.number(n,key==='Width'?4:2,key==='Age'?' h':key==='Width'?'′':key==='Setting interval'?' min':'°');
  }
  print(){window.print();}
}

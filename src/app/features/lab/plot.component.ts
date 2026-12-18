import { Component, computed, inject, signal } from '@angular/core';
import { SeriesLab } from './series';
import type { Sample } from '../discovery/analysis';

@Component({
  selector:'app-measurement-plot',
  template:`
    @if(lab.result();as r){
      @let g=geometry();
      <svg #plot viewBox="0 0 900 270" role="img" aria-label="Mesures en cyan, référence en violet, extrêmes en orange" (pointermove)="move($event)">
        @for(y of [20,75,130,185,240];track y){<path [attr.d]="'M30 '+y+'H870'" stroke="#95b8ff22"/>}
        <path [attr.d]="g.other" stroke="#b194ff" fill="none" opacity=".7"/>
        <path [attr.d]="g.main" stroke="#63deda" stroke-width="1.55" fill="none"/>
        @for(dot of g.dots;track $index){<circle [attr.cx]="dot.x" [attr.cy]="dot.y" r="4" fill="#ffb654"/>}
        <path [attr.d]="'M'+g.focus+' 15V248'" stroke="white" stroke-dasharray="3 3"/>
      </svg>
      <label>Mesure {{ g.index+1 }} / {{ r.count }} · {{ r.parameters.period?'phase':'x' }} = {{ g.point.time.toPrecision(7) }} · y = {{ g.point.value.toPrecision(7) }}
        <input type="range" #slider min="0" [max]="r.count-1" [value]="g.index" (input)="cursor.set(+slider.value)"></label>
      <small>Ordonnée de {{ g.lo.toPrecision(5) }} à {{ g.hi.toPrecision(5) }} · cyan, mesures · violet, référence compatible hors repliement · orange, 50 candidats au plus.
        {{ r.stats.gaps }} intervalles dépassent trois fois le pas médian. Tracé interrompu à ces endroits hors repliement.</small>
    }`,
  styles:[`svg{width:100%;background:linear-gradient(150deg,#131f3d,#060a19);border-radius:16px;cursor:crosshair}`]
})
export class MeasurementPlotComponent{
  readonly lab=inject(SeriesLab);
  readonly cursor=signal(0);
  private readonly paths=computed(()=>{
    const r=this.lab.result()!,data=r.phase,other=r.parameters.period||!r.comparison?[]:r.compared;
    const values=[...data,...other].map(p=>p.value);
    const lo=Math.min(...values),hi=Math.max(...values);
    const start=r.parameters.period?0:r.parameters.from,end=r.parameters.period?1:r.parameters.to;
    const x=(p:Sample)=>30+840*(p.time-start)/(end-start);
    const y=(p:Sample)=>hi===lo?130:240-220*(p.value-lo)/(hi-lo);
    const line=(rows:Sample[],step:number)=>rows.map((p,i)=>
      (i&&(r.parameters.period||p.time-rows[i-1].time<=step*3)?'L':'M')+x(p).toFixed(2)+' '+y(p).toFixed(2)).join(' ');
    return {lo,hi,start,end,x,main:line(data,r.stats.cadence),other:line(other,r.comparison?.cadence??0),dots:r.events.slice(0,50).map(p=>({
      x:x(r.parameters.period?{...p,time:((p.time-r.parameters.origin)%r.parameters.period)/r.parameters.period}:p),y:y(p)}))};
  });
  readonly geometry=computed(()=>{
    const points=this.lab.result()!.phase,g=this.paths();
    const index=Math.min(this.cursor(),points.length-1),point=points[index];
    return {...g,index,point,focus:g.x(point)};
  });
  move(event:PointerEvent){
    const box=(event.currentTarget as Element).getBoundingClientRect(),g=this.paths();
    const t=g.start+((event.clientX-box.left)*900/box.width-30)/840*(g.end-g.start);
    const a=this.lab.result()!.phase;
    let lo=0,hi=a.length-1;
    while(lo<hi){const mid=(lo+hi)>>1;if(a[mid].time<t)lo=mid+1;else hi=mid;}
    if(lo&&t-a[lo-1].time<a[lo].time-t)lo--;
    this.cursor.set(lo);
  }
}

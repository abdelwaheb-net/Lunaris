import { Component, computed, input } from '@angular/core';
import { Report } from './analysis';

@Component({
  selector:'app-series',
  template:`
    @let r=report();
    <div class="row between"><small>{{ stamp(r.input.points[0].time) }}</small><small>{{ stamp(r.input.points[r.input.points.length-1].time) }}</small></div>
    <svg viewBox="0 0 820 206" role="img" aria-label="Échantillons dans le temps, médiane en tirets, extrêmes classés en orange">
      <path [attr.d]="'M10 '+plot().mid+'h800'" stroke="#a295f3" stroke-dasharray="6 5"/>
      <path [attr.d]="plot().points" fill="none" stroke="#88cffc" stroke-width="3" stroke-linecap="round"/>
      @for(p of plot().events;track p.time){<circle [attr.cx]="p.x" [attr.cy]="p.y" r="4" fill="#ffba62"><title>{{ stamp(p.time) }}</title></circle>}
    </svg>
    <small>Temps UTC · axe vertical de {{ r.stats.min }} à {{ r.stats.max }} {{ r.input.unit }} · médiane en tirets · 20 extrêmes au plus en orange</small>
    <div class="table"><table><thead><tr><th>Instant UTC</th><th>{{ r.input.unit }}</th><th>Écart à la médiane</th><th>σ fourni</th><th>Z modifié</th></tr></thead>
      <tbody>@for(e of r.events.slice(0,20);track e.time){
        <tr><td>{{ stamp(e.time) }}</td><td>{{ e.value }}</td><td>{{ e.delta.toPrecision(4) }}
          @if(r.input.unit==='flux relatif'){ ({{ (100*e.delta/r.stats.mid).toFixed(3) }} %)}
        </td><td>{{ e.sigma??'—' }}</td><td>{{ e.z.toFixed(2) }}</td></tr>
      }</tbody></table></div>`,
  styles:[`svg{width:100%;background:repeating-linear-gradient(#101632 0 39px,#222b4a 40px);border-radius:14px}`]
})
export class SeriesComponent{
  readonly report=input.required<Report>();
  stamp(t:number){return new Date(t).toISOString();}
  readonly plot=computed(()=>{
    const {input,stats,events}=this.report(),start=input.points[0].time,end=input.points[input.points.length-1].time;
    const x=(t:number)=>10+800*(t-start)/(end-start);
    const y=(n:number)=>stats.min===stats.max?103:196-186*(n-stats.min)/(stats.max-stats.min);
    return {mid:y(stats.mid),points:input.points.map(p=>'M'+x(p.time).toFixed(2)+' '+y(p.value).toFixed(2)+'h.1').join(''),
      events:events.slice(0,20).map(p=>({time:p.time,x:x(p.time),y:y(p.value)}))};
  });
}

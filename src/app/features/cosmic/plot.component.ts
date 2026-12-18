import { Component, computed, input, signal } from '@angular/core';
import { numberLabel } from './lab';

export interface Line{title:string;x:number[];y:number[];color:string;errors?:number[];dots?:boolean}
@Component({
  selector:'app-science-plot',
  template:`
    @let g=graph();
    <figure>
      <div class="labels">@for(l of lines();track $index){<span [style.color]="l.color">● {{ l.title }}</span>}</div>
      <svg viewBox="0 0 720 305" role="img" [attr.aria-label]="ylabel()+' selon '+xlabel()">
        @for(i of [0,1,2,3,4];track i){
          <line x1="103" x2="690" [attr.y1]="24+i*56" [attr.y2]="24+i*56" stroke="#879eca38"/>
          <text x="96" text-anchor="end" [attr.y]="29+i*56">{{ fmt(g.ymax-i*g.dy/4) }}</text>
          <text [attr.x]="103+i*146.75" [attr.text-anchor]="i===4?'end':i===0?'start':'middle'" y="272">{{ fmt(g.xmin+i*g.dx/4) }}</text>
        }
        @if(g.ymin<0&&g.ymax>0){<line x1="103" x2="690" [attr.y1]="g.zero" [attr.y2]="g.zero" stroke="#f8cf8d"/>}
        @for(s of g.series;track $index){
          @if(s.dots){
            <path [attr.d]="s.bars" [attr.stroke]="s.color" opacity=".6"/>
            @for(d of s.samples;track $index){<circle [attr.cx]="d.x" [attr.cy]="d.y" r="2.3" [attr.fill]="s.color"/>}
          }@else{<polyline [attr.points]="s.line" [attr.stroke]="s.color" fill="none" stroke-width="2.3" stroke-linejoin="round"/>}
        }
        @if(readout();as point){
          <line [attr.x1]="point.x" [attr.x2]="point.x" y1="24" y2="248" stroke="#d6e3ff" stroke-dasharray="4 4"/>
          <circle [attr.cx]="point.x" [attr.cy]="point.y" r="4.5" fill="white"/>
        }
        <text x="396" y="300" text-anchor="middle">{{ xlabel() }}</text>
      </svg>
      <figcaption>{{ ylabel() }}</figcaption>
      @if(readout();as point){
        <label>Lecture · {{ point.text }}
          <input type="range" min="0" [max]="g.series[0].samples.length-1" [value]="point.index" (input)="cursor.set(+slider.value)" #slider aria-label="Parcourir les échantillons">
        </label>
      }
    </figure>`,
  styles:[`
    figure{margin:0;position:relative;min-width:0}svg{width:100%;display:block;background:linear-gradient(155deg,#07192f,#090d20);border-radius:16px}
    text{fill:#bfcee8;font:13px system-ui}.labels{display:flex;gap:14px;flex-wrap:wrap;font-size:13px;margin-bottom:10px}
    figcaption{font-size:13px;margin:8px 0 14px;color:#bfcee8}input{width:100%;accent-color:#72deff}
  `]
})
export class PlotComponent{
  readonly lines=input.required<Line[]>();readonly xlabel=input.required<string>();readonly ylabel=input.required<string>();
  readonly cursor=signal(0);readonly fmt=numberLabel;
  readonly graph=computed(()=>{
    const lines=this.lines(),xs=lines.flatMap(l=>l.x);
    const ys=lines.flatMap(l=>l.y.flatMap((v,i)=>[v+(l.errors?.[i]??0),v-(l.errors?.[i]??0)]));
    const xmin=Math.min(...xs),dx=Math.max(...xs)-xmin||1;
    const min=Math.min(...ys),max=Math.max(...ys),pad=(max-min||Math.abs(max)||1)*.05;
    const ymin=min-pad,ymax=max+pad,dy=ymax-ymin;
    const py=(v:number)=>24+(ymax-v)/dy*224;
    const series=lines.map(l=>{
      const samples=l.x.map((v,i)=>({x:103+(v-xmin)/dx*587,y:py(l.y[i]),text:numberLabel(v)+' → '+numberLabel(l.y[i])}));
      const bars=l.errors?samples.map((p,i)=>'M'+p.x+' '+py(l.y[i]+l.errors![i])+'V'+py(l.y[i]-l.errors![i])).join(''):'';
      return {samples,color:l.color,dots:l.dots,bars,line:samples.map(p=>p.x+','+p.y).join(' ')};
    });
    return {series,xmin,ymin,ymax,dx,dy,zero:py(0)};
  });
  readonly readout=computed(()=>{
    const samples=this.graph().series[0]?.samples;
    if(!samples?.length)return null;
    const index=Math.min(this.cursor(),samples.length-1);
    return {...samples[index],index};
  });
}

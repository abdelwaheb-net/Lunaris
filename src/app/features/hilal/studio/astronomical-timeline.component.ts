import { Component, computed, input, linkedSignal } from '@angular/core';
import { dayMs, hour } from '../../../core/config';
import { HilalSimulation } from '../hilal-simulation';

interface Span {start:number;end:number;name:string}

@Component({
  selector:'app-astronomical-timeline',
  template:`
    @let s=simulation();
    @let h=s.h;
    @let l=s.l;
    @let r=range();
    <section class="panel">
      <div class="row between">
        <div class="row" dir="ltr">
          <button (click)="s.days(-1)" [title]="l('Previous day')">−1 d</button>
          <button (click)="s.step(-5)" [title]="l('Back')">−5 min</button>
          <button class="primary" (click)="s.play()" [attr.aria-pressed]="s.playing()">{{s.playing()?'Ⅱ':'▶'}} {{l(s.playing()?'Pause':'Play')}}</button>
          <button (click)="s.step(5)" [title]="l('Forward')">+5 min</button>
          <button (click)="s.days(1)" [title]="l('Next day')">+1 d</button>
        </div>
        <div class="row" dir="ltr">
          <select #unit [attr.aria-label]="l('Playback rate')" [value]="s.unit()" (change)="s.unit.set(+unit.value)">
            <option value="1">1 s / s</option><option value="60">1 min / s</option>
            <option value="3600">1 h / s</option><option value="86400">1 d / s</option>
          </select>
          @for(n of [1,5,10,50];track n){
            <button (click)="s.speed.set(n)" [attr.aria-pressed]="s.speed()===n">×{{n}}</button>
          }
        </div>
      </div>
      <div class="track" dir="ltr">
        <input #scrub type="range" step="1000" [min]="r.start" [max]="r.end" [value]="s.instant()"
          [attr.aria-label]="l('Local time')" [attr.aria-valuetext]="h.time.format(s.instant(),'stamp')"
          [style.--elapsed]="elapsed()+'%'" (input)="s.seek(scrub.valueAsNumber)">
        @for(mark of marks();track $index){
          @if(mark.at!=null&&mark.at>=r.start&&mark.at<=r.end){
            <i [style.left.%]="(mark.at-r.start)*100/(r.end-r.start)" [style.background]="mark.color"></i>
          }
        }
      </div>
      <div class="row between" dir="ltr">
        <small>{{h.time.format(r.start,'stamp')}}</small>
        <bdi>{{h.time.format(s.instant(),'clock')}} · {{h.time.local(s.instant()).offset}}</bdi>
        <small>{{h.time.format(r.end,'stamp')}}</small>
      </div>
      <div class="row between actions">
        <div class="row">
          @for(name of spans;track name){
            <button (click)="choose(name)" [attr.aria-pressed]="r.name===name"
              [disabled]="($index>2&&!cycle())">{{l(name)}}</button>
          }
        </div>
        <div class="row">
          @for(mark of marks();track $index){
            <button [disabled]="mark.at==null" (click)="s.seek(mark.at)">
              <span [style.background]="mark.color"></span>{{mark.name}}
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles:[`
    :host{display:block;min-width:0}
    .panel{padding:14px 16px}.row{gap:5px}
    button,select{font-size:12px;padding:6px 10px;min-height:35px;border-radius:9px}
    .track{position:relative;display:flex;align-items:center;margin-block:18px 10px;padding-inline:7px}
    input[type=range]{appearance:none;width:100%;height:5px;padding:0;border:0;border-radius:8px;margin:0;background:linear-gradient(90deg,#62ccff,#a990ff var(--elapsed),#374a71 var(--elapsed))}
    input::-webkit-slider-thumb{appearance:none;border-radius:50%;width:15px;height:15px;background:#eaf9ff;box-shadow:0 0 0 4px #75dfff42;position:relative;z-index:2}
    i{display:block;width:2px;height:14px;top:-5px;position:absolute;pointer-events:none}
    bdi{font:13px 'DM Mono',monospace;color:#c7edff}
    .actions{margin-top:11px;gap:8px}.actions button{font-size:12px;padding:6px 9px;background-color:transparent}
    span{display:inline-block;width:7px;height:7px;border-radius:50%;margin-inline-end:6px}
    @media(max-width:600px){button,select{padding:6px 8px}.panel{padding:12px}.between{gap:9px}small{font-size:11px}}
  `]
})
export class AstronomicalTimelineComponent {
  readonly simulation=input.required<HilalSimulation>();
  readonly spans=['6 h','Local date','7 d','Lunation','New moon'];
  readonly cycle=computed(()=>this.simulation().frame()?.cycle);
  private readonly selection=linkedSignal<Span|null>(()=>{this.simulation().h.site();return null;});
  readonly range=computed(()=>{
    const s=this.simulation(),fixed=this.selection(),now=s.instant();
    return fixed&&now>=fixed.start&&now<=fixed.end?fixed:{start:s.start(),end:s.end()-1,name:'Local date'};
  });
  readonly elapsed=computed(()=>{
    const r=this.range();
    return (this.simulation().instant()-r.start)*100/(r.end-r.start);
  });
  readonly nearest=computed(()=>{
    const cycle=this.cycle(),now=this.simulation().instant();
    if(!cycle)return null;
    return now-cycle[0]<=cycle[1]-now?cycle[0]:cycle[1];
  });
  readonly marks=computed(()=>{
    const {h,ui,l}=this.simulation(),e=h.forecast();
    return [
      {name:ui.sunset,at:e.sunset,color:'#ffc472'},
      {name:l('Suggested time'),at:e.best?.time??null,color:'#80ebd3'},
      {name:ui.moonset,at:e.moonset,color:'#a0bfff'},
      {name:l('Conjunction'),at:this.nearest(),color:'#c8a8ff'}
    ];
  });
  choose(name:string){
    const s=this.simulation(),now=s.instant(),cycle=this.cycle();
    s.pause();
    if(name==='Local date'){this.selection.set(null);return;}
    let start=now-3*hour,end=now+3*hour;
    if(name==='7 d'){
      start=s.day().subtract({days:3}).toZonedDateTime(s.h.site().timezone).epochMilliseconds;
      end=s.day().add({days:4}).toZonedDateTime(s.h.site().timezone).epochMilliseconds-1;
    }else if(name==='Lunation'&&cycle){
      [start,end]=cycle;
    }else if(name==='New moon'&&cycle){
      const nearest=this.nearest()!;
      start=nearest-dayMs;end=nearest+3*dayMs;
      s.seek(nearest);
    }
    this.selection.set({start,end,name});
  }
}

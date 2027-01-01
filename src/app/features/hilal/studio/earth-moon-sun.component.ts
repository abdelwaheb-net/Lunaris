import { Component, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { radii } from '../../../core/body-facts';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { LunarFrame } from '../simulation';
import { PhaseDiscComponent } from '../lunar-view.component';
import { Focus, Layer, layers, SpaceScene } from './space-scene';

@Component({
  selector:'app-earth-moon-sun',
  imports:[PhaseDiscComponent],
  template:`
    <div class="cosmos">
      @if(!fallback()){
        <canvas #space [attr.aria-label]="l('Space view')" dir="ltr"></canvas>
        <canvas #labels aria-hidden="true"></canvas>
        <div class="tools" dir="ltr">
          <button (click)="scene()?.zoom(.76)" [attr.aria-label]="l('Zoom')+' +'">+</button>
          <button (click)="scene()?.zoom(1.32)" [attr.aria-label]="l('Zoom')+' −'">−</button>
          <button (click)="focus('system')" [title]="l('Reset')" [attr.aria-label]="l('Reset')">↺</button>
        </div>
      } @else {
        <svg viewBox="0 0 620 400" [attr.aria-label]="l('Elongation')">
          <defs>
            <radialGradient id="earth"><stop stop-color="#4285b9"/><stop offset="1" stop-color="#143a75"/></radialGradient>
          </defs>
          <g transform="translate(208 200)">
            <circle r="145" fill="none" stroke="#6377ae" stroke-dasharray="3 6"/>
            <path d="M0 0H310" stroke="#ffcf81"/>
            <g [attr.transform]="'rotate('+angle()+')'">
              <path d="M0 0H145" stroke="#98e8ff"/><circle cx="145" r="14" fill="#b4bdcd"/>
            </g>
            <circle r="34" fill="url(#earth)"/><circle cx="310" r="51" fill="#ffdf93"/>
            <text y="56">{{l('Earth')}}</text><text x="310" y="76">{{l('Sun')}}</text>
            <text [attr.x]="mx()" [attr.y]="my()+32">{{l('Moon')}}</text>
          </g>
        </svg>
        <app-phase-disc [frame]="frame()"/>
        <span class="stamp">2D · {{l('Not to scale')}}</span>
      }
      <div class="readout">
        <bdi>{{ui.prefs.distance(frame().space.moon.length())}}</bdi>
        <span>ARCL · {{ui.angle(frame().geoElongation,2)}}</span>
      </div>
    </div>
    @if(!fallback()){
      <div class="toolbar row between">
        <div class="row">
          @for(c of perspectives;track c[0]){
            @if(c[0]!=='sun'||scientific()){
              <button (click)="focus(c[0])" [attr.aria-pressed]="target()===c[0]">{{l(c[1])}}</button>
            }
          }
        </div>
        <label class="row"><input type="checkbox" [checked]="scientific()" (change)="scale()">{{l('Scientific scale')}}</label>
      </div>
      <details>
        <summary>{{l('Layers')}} · {{scientific()?l('Scientific scale'):l('Not to scale')}}</summary>
        <div class="row">
          @for(layer of layers;track layer){
            <label class="row"><input type="checkbox" [checked]="visible()[layer]" (change)="toggle(layer)">{{l(layer)}}</label>
          }
        </div>
        <small>{{l('Camera controls')}}</small>
        @if(scientific()){
          <div dir="ltr">R⊕ = {{ui.number(radii['Terre'],4,' km')}} · R☾ = {{ui.number(radii['Lune'],1,' km')}} · R☉ = {{ui.number(radii['Soleil'],0,' km')}}</div>
        }
        @if(frame().cycle;as period){
          <small>{{l('Lunar orbit')}} · {{h.time.format(period[0],'stamp')}} – {{h.time.format(period[1],'stamp')}}</small>
        }
      </details>
      <small class="caption">{{scientific()?l('Scale note'):l('Teaching scale note')}}</small>
    }
  `,
  styles:[`
    :host{display:block;min-width:0}
    .cosmos{position:relative;isolation:isolate;overflow:hidden;height:var(--scene-height);background:radial-gradient(ellipse at 55% 65%,#0e1e3b,transparent 75%),#030817}
    canvas,svg{width:100%;height:100%;position:absolute;inset:0;display:block}
    canvas:first-child{cursor:grab;touch-action:none}canvas:first-child:active{cursor:grabbing}canvas+canvas{pointer-events:none}
    .tools{position:absolute;inset:14px 14px auto auto;display:grid;gap:5px}
    .tools button{min-height:34px;width:34px;padding:2px;background:#101c35ce;font-size:18px}
    .readout,.stamp{position:absolute;bottom:12px;inset-inline-start:12px;display:flex;flex-wrap:wrap;gap:10px;pointer-events:none;font-size:12px;color:#bde2ff;font-variant-numeric:tabular-nums}
    .readout>*{border-radius:7px;background:#0a162cce;padding:5px 8px}
    .stamp{top:16px;bottom:auto}.toolbar,.toolbar .row,details .row{gap:6px}
    .toolbar{padding:10px 14px}.toolbar button{font-size:12px;min-height:34px;padding:6px 10px}
    details,.caption{display:block;padding:0 15px 9px;color:var(--muted);font-size:12px}
    summary{cursor:pointer;color:#aed7ff}details div{margin-block:8px}
    details label,.toolbar label{font-size:13px}
    text{fill:#d2e6ff;text-anchor:middle;font:15px system-ui}
    app-phase-disc{display:block;position:absolute;width:12%;right:7%;top:5%}
  `]
})
export class EarthMoonSunComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly frame=input.required<LunarFrame>();
  readonly layers=layers;
  readonly radii=radii;
  readonly visible=signal(Object.fromEntries(layers.map(key=>[key,true])) as Record<Layer,boolean>);
  readonly scientific=signal(false);
  readonly fallback=signal(false);
  readonly target=signal<Focus>('system');
  readonly perspectives=[['system','Overview'],['earth','Earth'],['site','Observing site'],['moon','Moon'],['sun','Solar System']] as const;
  readonly scene=signal<SpaceScene|null>(null);
  readonly angle=computed(()=>this.frame().geoElongation*(this.frame().phase<.5?-1:1));
  readonly mx=computed(()=>145*Math.cos(this.angle()*Math.PI/180));
  readonly my=computed(()=>145*Math.sin(this.angle()*Math.PI/180));
  private readonly space=viewChild<ElementRef<HTMLCanvasElement>>('space');
  private readonly labels=viewChild<ElementRef<HTMLCanvasElement>>('labels');
  constructor(){
    afterNextRender(()=>{
      try{
        this.scene.set(new SpaceScene(this.space()!.nativeElement,this.labels()!.nativeElement,()=>this.fallback.set(true)));
      }catch{this.fallback.set(true);}
    });
    effect(()=>{
      const scene=this.scene();
      if(!scene)return;
      if(this.fallback()){scene.dispose();this.scene.set(null);return;}
      scene.update({frame:this.frame(),site:this.h.site(),scientific:this.scientific(),visible:this.visible(),
        names:['Earth','Moon','Sun'].map(this.l)});
    });
  }
  focus(value:Focus){this.target.set(value);this.scene()?.look(value);}
  scale(){this.scientific.update(v=>!v);this.focus('system');}
  toggle(layer:Layer){this.visible.update(state=>({...state,[layer]:!state[layer]}));}
  ngOnDestroy(){this.scene()?.dispose();}
}

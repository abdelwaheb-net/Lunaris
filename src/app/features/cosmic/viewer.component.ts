import { Component, ElementRef, afterNextRender, computed, effect, input, signal, viewChild } from '@angular/core';
import { frame, palette } from './frame';
import { Run, numberLabel } from './lab';
import type { CosmicScene } from './scene';

@Component({
  selector:'app-cosmic-viewer',
  template:`
    <article #stage class="stage stack">
      @let f=view();
      <div class="row between"><span class="kicker">{{ f.points.length }} points · {{ f.unit }}</span>
        <div class="row">
          @if(scene()){<button (click)="flat.set(!flat())">{{ flat()?'En 3D':'En 2D' }}</button>
            @if(!flat()){<button (click)="scene()?.reset()">Recentrer</button>}}
          @if(full){<button (click)="fullscreen(stage)">Plein écran</button>}
          @if(vr()&&!flat()){<button (click)="enter()">Entrer en VR</button>}
        </div>
      </div>
      <div class="viewport">
        <canvas #canvas [hidden]="flat()||!scene()" aria-label="Nuage 3D, glisser pour tourner et molette pour zoomer"></canvas>
        @if(flat()||!scene()){
          <svg viewBox="-120 -120 240 240" role="img" aria-label="Projection XY des points">
            <path d="M-115 0H115M0 -115V115" stroke="#93dafa40" stroke-width=".45"/>
            @for(p of f.points;track $index){
              <circle [attr.cx]="105*p.x/f.scale" [attr.cy]="-105*p.y/f.scale" [attr.r]="p.group===2||p.group===3?1.8:.84" [attr.fill]="colors[p.group]" (click)="picked.set($index)"/>
            }
          </svg>
        }
      </div>
      <div class="row">
        <button (click)="playing.set(!playing())">{{ playing()?'Pause':'Lecture' }}</button>
        <label class="range">{{ run().result!.x.label }} · {{ fmt(run().result!.x.values[index()]) }} {{ run().result!.x.unit }}
          <input #time type="range" min="0" [max]="last()" [value]="index()" (input)="playing.set(false);cursor.set(+time.value)"></label>
        <select #speed aria-label="Vitesse de lecture" (change)="rate.set(+speed.value)">
          <option value="1">×1</option><option value="2">×2</option><option value="4">×4</option>
        </select>
      </div>
      <small>{{ f.legend }} Lecture à pas d’échantillon, vitesse physique variable. Sélection par clic ou numéro.</small>
      <div class="row">
        <label>Point<input #point type="number" min="1" [max]="f.points.length" [value]="selected()+1" (change)="choose(point.valueAsNumber)"></label>
        @if(f.points[selected()];as p){<span class="mono">x {{ fmt(p.x) }} · y {{ fmt(p.y) }} · z {{ fmt(p.z) }} {{ f.unit }}</span>}
      </div>
      @if(error()){<small role="status">{{ error() }}</small>}
    </article>`,
  styles:[`
    .stage{min-width:0}.stage:fullscreen{background:#050a1b;padding:20px;overflow:auto}
    .viewport{height:clamp(270px,48dvh,570px);border-radius:18px;overflow:hidden;background:radial-gradient(ellipse at 46% 50%,#162852,#03091b 75%);border:1px solid #9ac4ff22}
    svg,canvas{width:100%;height:100%;touch-action:none}canvas[hidden]{display:none}circle{cursor:pointer}circle:hover{stroke:white}
    .range{flex:1;min-width:140px}.range input{width:100%;accent-color:#7fe8ff}input[type=number]{width:100px}
  `]
})
export class ViewerComponent{
  readonly run=input.required<Run>();readonly fmt=numberLabel;readonly colors=palette;
  readonly flat=signal(false);readonly vr=signal(false);readonly full=document.fullscreenEnabled;
  readonly scene=signal<CosmicScene|null>(null);readonly error=signal('');
  readonly cursor=signal(-1);readonly picked=signal(0);readonly rate=signal(1);readonly playing=signal(false);
  readonly last=computed(()=>this.run().result!.x.values.length-1);
  readonly index=computed(()=>this.cursor()<0?Math.floor(this.last()*.65):Math.min(this.cursor(),this.last()));
  readonly view=computed(()=>frame(this.run(),this.index()));
  readonly selected=computed(()=>Math.min(this.picked(),this.view().points.length-1));
  private readonly canvas=viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private closed=false;
  constructor(){
    afterNextRender(async()=>{
      try{
        const {CosmicScene}=await import('./scene');
        if(this.closed)return;
        this.scene.set(new CosmicScene(this.canvas().nativeElement,i=>this.picked.set(i)));
      }catch{this.error.set('WebGL indisponible · projection XY active.');return;}
      try{this.vr.set(!!await navigator.xr?.isSessionSupported('immersive-vr'));}catch{/* standard display */}
    });
    effect(()=>this.scene()?.draw(this.view()));
    effect(clean=>{
      if(!this.playing())return;
      const interval=window.setInterval(()=>{
        if(document.hidden)return;
        const i=this.index();this.cursor.set(i===this.last()?0:i+1);
      },120/this.rate());
      clean(()=>window.clearInterval(interval));
    });
  }
  choose(n:number){if(Number.isInteger(n)&&n>0&&n<=this.view().points.length)this.picked.set(n-1);}
  async fullscreen(stage:HTMLElement){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();}
    catch{this.error.set('Plein écran indisponible.');}
  }
  async enter(){try{await this.scene()?.enter();}catch{this.error.set('Session VR indisponible.');}}
  ngOnDestroy(){this.closed=true;this.scene()?.destroy();}
}

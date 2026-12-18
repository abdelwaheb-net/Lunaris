import { Component, ElementRef, ViewChild, computed, effect, input, signal } from '@angular/core';
import type { Transfer } from './transfer';
import type { createRenderer } from './renderer';

@Component({
  selector:'app-trajectory',
  template:`
    @let m=model(); @let p=pose();
    <canvas #canvas [hidden]="!active()||flat()" aria-label="Simulation héliocentrique 3D"></canvas>
    @if(!active()||flat()){
      <svg viewBox="-115 -115 230 230" role="img" aria-label="Transfert dans le plan orbital">
        <g transform="scale(1,-1)">
          <circle r="3" fill="#ffcf85"/>
          @for(planet of [m.from,m.to];track planet.id){<circle [attr.r]="scale(planet.r)" fill="none" stroke="#524c87"/>}
          <polyline [attr.points]="line()" fill="none" stroke="#6bf4d6"/>
          <circle [attr.cx]="scale(p.origin.x)" [attr.cy]="scale(p.origin.y)" r="3.5" [attr.fill]="m.from.color"/>
          <circle [attr.cx]="scale(p.target.x)" [attr.cy]="scale(p.target.y)" r="3.5" [attr.fill]="m.to.color"/>
          <circle [attr.cx]="scale(p.ship.x)" [attr.cy]="scale(p.ship.y)" r="2" fill="white"/>
        </g>
      </svg>
    }
    <div class="row"><b [style.color]="m.from.color">{{ m.from.name }}</b>→<b [style.color]="m.to.color">{{ m.to.name }}</b>
      <span>● Sonde</span>
      @if(active()){<button (click)="flat.set(!flat())">{{ flat()?'Vue 3D':'Vue plane' }}</button>}
      @else if(failed()){<small>3D indisponible · projection plane</small>}
    </div>
    <small>Orbite de départ orientée sur l’axe horizontal. Tailles symboliques. Faites pivoter la scène 3D par glissement.</small>`,
  styles:[`canvas,svg{width:100%;height:min(78vw,clamp(285px,45vh,510px));background:radial-gradient(ellipse,#1e2144,#06081c);border-radius:18px;margin-bottom:10px}`]
})
export class TrajectoryComponent{
  @ViewChild('canvas',{static:true}) private canvas!:ElementRef<HTMLCanvasElement>;
  readonly model=input.required<Transfer>();
  readonly fraction=input.required<number>();
  readonly flat=signal(false);
  readonly active=signal<ReturnType<typeof createRenderer>|null>(null);
  readonly failed=signal(false);
  readonly pose=computed(()=>this.model().position(this.fraction()));
  readonly line=computed(()=>this.model().path.map(p=>this.scale(p.x)+','+this.scale(p.y)).join(' '));
  private disposed=false;
  scale(n:number){return n*100/this.model().extent;}
  constructor(){effect(()=>this.active()?.set(this.model(),this.fraction()));}
  async ngAfterViewInit(){
    try{
      const module=await import('./renderer');
      if(!this.disposed)this.active.set(module.createRenderer(this.canvas.nativeElement));
    }catch{this.failed.set(true);}
  }
  ngOnDestroy(){this.disposed=true;this.active()?.dispose();}
}

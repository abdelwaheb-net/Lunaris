import { Component, computed, inject, signal } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { PreferencesService } from '../../core/preferences.service';
import { dayMs } from '../../core/config';
import { Camera, PlanetariumService } from './planetarium.service';

const home:Camera = { yaw:.25,pitch:.72,zoom:1,x:0,y:0 };

@Component({
  providers:[PlanetariumService],
  template:`
    <main class="module stack">
      <div class="row between">
        <div><p class="kicker">Géométrie héliocentrique</p><h1>Planétarium 3D</h1></div>
        <div><span class="tag">{{ simulated() ? 'Simulation' : 'Instant d’ouverture' }}</span> {{ clock.format(time(),'stamp') }}</div>
      </div>
      <section class="stage">
        <svg #scene viewBox="-480 -300 960 600" aria-label="Système solaire en perspective"
          (pointerdown)="grab($event,scene)" (pointermove)="move($event)" (pointerup)="release($event)" (pointercancel)="drag=null"
          (wheel)="$event.preventDefault();zoom($event.deltaY>0 ? 0.84 : 1.18)">
          @if (showOrbits()) {
            @for (line of frame().lines; track $index) {
              <path [attr.d]="line" stroke="#7390dd66" stroke-width="1" fill="none" vector-effect="non-scaling-stroke"/>
            }
          }
          @for (p of frame().dots;track p.name) {
            <defs>
              <radialGradient [attr.id]="'body-'+p.name" [attr.cx]="p.lightX" [attr.cy]="p.lightY" r=".78">
                <stop stop-color="#fff7da"/><stop offset=".36" [attr.stop-color]="p.color"/>
                <stop offset="1" [attr.stop-color]="p.parent ? '#070f24' : '#ff7233'"/>
              </radialGradient>
            </defs>
            <g [attr.transform]="'translate('+p.x+' '+p.y+')'" [attr.data-body]="p.name">
              <title>{{ p.name }}</title>
              @if (p.name==='Saturne') { <ellipse [attr.rx]="p.r*1.8" [attr.ry]="p.r*.5" stroke="#d7b991" stroke-width="4" fill="none" transform="rotate(-22)"/> }
              @if (p.name===selected()) { <circle [attr.r]="p.r+6" fill="none" stroke="#cadfff" stroke-dasharray="3 4"/> }
              <circle [attr.r]="p.r" [attr.fill]="'url(#body-'+p.name+')'" [class.sun]="!p.parent"/>
              <circle [attr.r]="p.r+5" fill="transparent"/>
              @if (p.parent==='Soleil' || !p.parent || p.name===selected() || camera().zoom>3) {
                <text font-size="14" fill="#e7edff" text-anchor="middle" [attr.y]="-p.r-9">{{ p.name }}</text>
              }
            </g>
          }
        </svg>
        <div class="row tools">
          <button aria-label="Zoom avant" (click)="zoom(1.25)">+</button>
          <button aria-label="Zoom arrière" (click)="zoom(.8)">−</button>
          <button (click)="pan.set(!pan())" [attr.aria-pressed]="pan()">Déplacer</button>
          <button (click)="reset()">Recentrer</button>
        </div>
      </section>
      <div class="panel stack">
        <div class="row between">
          <div class="row">
            <select #target aria-label="Astre" (change)="selected.set(target.value)">
              @for (p of names;track p) { <option [value]="p" [selected]="selected()===p">{{ p }}</option> }
            </select>
            <button (click)="focus.set(selected());camera.set(home)">Suivre</button>
            <button [attr.aria-pressed]="!!camera().eye" (click)="camera().eye ? reset() : fly(0,0,0)">Caméra libre</button>
            <button (click)="showOrbits.set(!showOrbits())" [attr.aria-pressed]="showOrbits()">Orbites</button>
          </div>
          @if (body();as p) {<span>{{ p.parent ? 'Distance au centre de ' + p.parent + ' · ' + prefs.distance(p.distance) : 'Soleil · étoile centrale' }}</span>}
        </div>
        @if (camera().eye) {
          <div class="row">
            <button (click)="fly(0,0,1)">Avancer</button><button (click)="fly(0,0,-1)">Reculer</button>
            <button (click)="fly(-1,0,0)">Gauche</button><button (click)="fly(1,0,0)">Droite</button>
            <button (click)="fly(0,1,0)">Monter</button><button (click)="fly(0,-1,0)">Descendre</button>
            <small>Glisser pour regarder autour de soi. Le zoom réduit le pas de déplacement.</small>
          </div>
        }
        <div class="row">
          <button class="primary" (click)="toggle()">{{ playing() ? 'Pause' : 'Lecture' }}</button>
          <select #rate aria-label="Vitesse" (change)="speed.set(+rate.value)">
            @for (n of [-30,-1,1/24,1,7,30]; track n) { <option [value]="n" [selected]="speed()===n">{{ n===1/24 ? '1 heure/s' : n+' j/s' }}</option> }
          </select>
          <button (click)="present()">Maintenant</button>
          <span class="hint">Glisser pour tourner · molette pour zoomer</span>
        </div>
        <small>Positions calculées en 3D, distances solaires logarithmiques. Rayons et écarts des lunes amplifiés. Les courbes sont des trajectoires échantillonnées sur une révolution. Aucun alignement ne doit être déduit du dessin.</small>
      </div>
    </main>`,
  styles:[`.stage{position:relative;border-radius:20px;border:1px solid #283b61;overflow:hidden;
    background:radial-gradient(ellipse at center,#152449,#050b19 75%)}
    .stage svg{display:block;width:100%;height:clamp(340px,60vh,770px);touch-action:none;cursor:grab;user-select:none}
    g{cursor:pointer}.sun{filter:drop-shadow(0 0 18px #ff9a4a)}.tools{position:absolute;left:12px;bottom:12px}
    text{paint-order:stroke;stroke:#0d1931;stroke-width:3px}
    @media(max-width:550px){.tools button{padding:7px 9px}text{font-size:24px}}`]
})
export class PlanetariumComponent {
  readonly clock = inject(AstronomicalTimeService);
  readonly prefs = inject(PreferencesService);
  private readonly engine = inject(PlanetariumService);
  readonly home=home;
  readonly time=signal(Date.now());
  readonly names=this.engine.positions(this.time()).map(p=>p.name);
  readonly camera=signal(home);
  readonly selected=signal('Terre');
  readonly focus=signal('Soleil');
  readonly pan=signal(false);
  readonly showOrbits=signal(true);
  readonly speed=signal(1);
  readonly simulated=signal(false);
  readonly playing=signal(false);
  readonly frame=computed(()=>this.engine.scene(this.time(),this.camera(),this.focus()));
  readonly body=computed(()=>this.frame().bodies.find(p=>p.name===this.selected()));
  fly(x:number,y:number,z:number) {
    const camera=this.camera(), step=70/camera.zoom;
    this.pan.set(false);
    this.camera.set(this.engine.fly(camera,this.frame().origin,x*step,y*step,z*step));
  }
  private animation=0;
  drag:{x:number;y:number;initial:Camera;body?:string;scale:number}|null=null;
  grab(e: PointerEvent, svg: Element) {
    const body = (e.target as Element).closest('[data-body]')?.getAttribute('data-body') ?? undefined;
    this.drag={x:e.clientX,y:e.clientY,initial:this.camera(),body,scale:Math.max(960/svg.clientWidth,600/svg.clientHeight)};
    svg.setPointerCapture(e.pointerId);
  }
  move(e:PointerEvent) {
    if (!this.drag) return;
    const {initial,x,y,scale}=this.drag;
    const dx=e.clientX-x,dy=e.clientY-y;
    if (Math.hypot(dx,dy)<3) return;
    if (initial.eye && (this.pan()||e.shiftKey)) {
      this.camera.set(this.engine.fly(initial,initial.eye,-dx*scale/initial.zoom,dy*scale/initial.zoom,0));
      return;
    }
    this.camera.set(this.pan()||e.shiftKey ? {...initial,x:initial.x+dx*scale,y:initial.y+dy*scale} :
      {...initial,yaw:initial.yaw+dx*.009,pitch:Math.max(-1.57,Math.min(1.57,initial.pitch+dy*.009))});
  }
  release(e:PointerEvent) {
    if (this.drag?.body && Math.hypot(e.clientX-this.drag.x,e.clientY-this.drag.y)<4) this.selected.set(this.drag.body);
    this.drag=null;
  }
  zoom(factor:number){this.camera.update(v=>({...v,zoom:Math.min(15,Math.max(.25,v.zoom*factor))}));}
  reset(){this.focus.set('Soleil');this.camera.set(home);this.pan.set(false);}
  present(){this.stop();this.time.set(Date.now());this.simulated.set(false);}
  toggle() {
    if (this.playing()) { this.stop(); return; }
    this.playing.set(true);
    this.simulated.set(true);
    let previous=performance.now();
    const animate=(now:number)=>{
      if (now-previous>40) {
        const next=Math.round(this.time()+Math.min(now-previous,200)*this.speed()*dayMs/1000);
        if (next<Date.UTC(1900,0) || next>=Date.UTC(2101,0)) {this.stop();return;}
        this.time.set(next);
        previous=now;
      }
      this.animation=requestAnimationFrame(animate);
    };
    this.animation=requestAnimationFrame(animate);
  }
  stop(){cancelAnimationFrame(this.animation);this.playing.set(false);}
  ngOnDestroy(){this.stop();}
}

import { Component, ElementRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Engineering } from '../engineering/design';
import { VehicleScene } from './vehicle-scene';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Immersive Space Operations · modèles pédagogiques</p><h1>Atelier orbital</h1>
        <p>Maquettes géométriques fictives. Le mouvement circulaire utilise les paramètres du laboratoire. Aucune station ni aucun véhicule réel n’est connecté.</p></header>
      <div class="row">
        @for(t of types;track t){<button (click)="type.set(t)" [attr.aria-pressed]="type()===t">{{ t }}</button>}
        <button (click)="running.set(false);speed.set(60);orbit.set(!orbit())" [attr.aria-pressed]="orbit()">Vue orbitale</button>
        <button (click)="spread.set(!spread())" [attr.aria-pressed]="spread()">Vue éclatée</button>
      </div>
      @if(engineering.result();as r){
        <article class="panel stack" #stage>
          <div class="row between">
            <span class="tag">{{ orbit()?'Simulation · modèle agrandi':'Inspection · glisser pour tourner' }}</span>
            <button (click)="scene()?.reset()">Recentrer</button>
            @if(full){<button (click)="fullscreen(stage)">Plein écran</button>}
            @if(vr()){<button (click)="enter()">Entrer en VR</button>}
          </div>
          <canvas #view aria-label="Modèle conceptuel interactif du véhicule"></canvas>
          @if(error()){<p class="warm" role="status">{{ error() }}</p>}
          @if(orbit()){
            <div class="row">
              <button (click)="running.set(!running())" [attr.aria-pressed]="running()">{{ running()?'Pause':'Animer une révolution' }}</button>
              <label>Vitesse<select #rate (change)="speed.set(+rate.value)"><option value="60">×60</option><option value="600">×600</option><option value="3600">×3600</option></select></label>
            </div>
            <label>Temps écoulé · {{ (phase()*r.period/360).toFixed(2) }} min / {{ r.period.toFixed(2) }} min
              <input #theta type="range" min="0" max="360" [value]="phase()" (input)="phase.set(+theta.value)"></label>
            <p>Altitude {{ engineering.values().height }} km · inclinaison {{ engineering.values().inclination }}° · orientation et phase initiales arbitraires.</p>
          }
          <div class="row">@for(p of parts;track p[0];let i=$index){
            <button [attr.aria-pressed]="module()===i" (click)="module.set(i)">{{ p[0] }}</button>
          }</div>
          <p>{{ parts[module()][1] }} · configuration {{ engineering.name() }} · masse de référence {{ r.mass.toFixed(2) }} kg.</p>
        </article>
      } @else {<p>Complétez les paramètres de conception pour générer la scène.</p>}
      <div class="row"><a routerLink="/ingenierie">Modifier le concept →</a><a routerLink="/jumeau">Globe et positions SGP4 →</a></div>
    </main>`,
  styles:[`canvas{width:100%;height:clamp(290px,53dvh,680px);touch-action:none;background:radial-gradient(ellipse,#182957,#030511 79%);border-radius:16px}
    article:fullscreen{overflow:auto;background:#050c21;border-radius:0}article:fullscreen canvas{height:60dvh}`]
})
export class OperationsComponent{
  readonly engineering=inject(Engineering);
  readonly types=['Satellite','Station','Véhicule'];
  readonly parts=[['Plateforme','La structure distribue les charges et abrite les systèmes de bord'],
    ['Panneaux','Les générateurs solaires alimentent le bord et rechargent les batteries hors éclipse'],
    ['Module utile','Instrument, volume de recherche ou capsule selon le modèle']];
  readonly type=signal(this.types[0]);
  readonly module=signal(0);
  readonly orbit=signal(false);
  readonly spread=signal(false);
  readonly phase=signal(0);
  readonly running=signal(false);
  readonly speed=signal(60);
  readonly full=document.fullscreenEnabled;
  readonly vr=signal(false);
  readonly error=signal('');
  readonly scene=signal<VehicleScene|null>(null);
  private readonly view=viewChild<ElementRef<HTMLCanvasElement>>('view');
  private readonly layout=computed(()=>({...this.engineering.values(),type:this.type(),module:this.module(),orbit:this.orbit(),spread:this.spread()}));
  constructor(){
    afterNextRender(async()=>{
      const canvas=this.view()?.nativeElement;
      if(!canvas)return;
      try{this.scene.set(new VehicleScene(canvas));}catch{this.error.set('WebGL indisponible. Les paramètres et explications restent accessibles.');return;}
      try{this.vr.set(!!await navigator.xr?.isSessionSupported('immersive-vr'));}catch{/* classic mode */}
    });
    effect(cleanup=>{
      const period=this.engineering.result()?.period;
      if(!period||!this.orbit()||!this.running())return;
      const speed=this.speed();
      let previous=performance.now(),frame=0;
      this.phase.update(p=>p>=360?0:p);
      const tick=(now:number)=>{
        const elapsed=Math.max(0,now-previous);previous=now;
        this.phase.update(p=>Math.min(360,p+360*elapsed*speed/(period*60000)));
        if(this.phase()>=360)this.running.set(false);
        else frame=requestAnimationFrame(tick);
      };
      frame=requestAnimationFrame(tick);
      cleanup(()=>cancelAnimationFrame(frame));
    });
    effect(()=>this.scene()?.layout(this.layout()));
    effect(()=>this.scene()?.show(this.phase()*Math.PI/180));
  }
  async fullscreen(stage:HTMLElement){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();}
    catch{this.error.set('Plein écran indisponible.');}
  }
  async enter(){try{await this.scene()?.enter();}catch{this.error.set('Session VR refusée ou indisponible.');}}
  ngOnDestroy(){this.scene()?.destroy();}
}

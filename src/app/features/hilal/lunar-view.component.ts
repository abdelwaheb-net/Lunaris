import { Component, ElementRef, afterNextRender, computed, effect, inject, input, model, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { LunarisText } from '../../core/lunaris-text';
import { LunarFrame } from './simulation';

// Orthographic lunar disc for comparison cards and devices without WebGL.
// The terminator is the visible half of the projected great circle.
@Component({
  selector:'app-phase-disc',
  template:`<svg viewBox="-105 -105 210 210" aria-hidden="true">
    <circle r="100" [attr.fill]="shade()?'#333d50':'#070a13'" stroke="#879ab33d"/>
    <path [attr.d]="path()" [attr.transform]="'rotate('+((frame().tilt??0)-90)+')'" fill="#fff3d6"/>
  </svg>`,styles:[':host,svg{display:block;width:100%}']
})
export class PhaseDiscComponent {
  readonly frame=input.required<LunarFrame>();
  readonly shade=input(true);
  readonly path=computed(()=>{
    const k=1-2*this.frame().fraction;
    return 'M0 -100A100 100 0 0 1 0 100A'+Math.abs(k*100)+' 100 0 0 '+(k>0?0:1)+' 0 -100Z';
  });
}

@Component({
  selector:'app-lunar-surface',imports:[PhaseDiscComponent],
  template:`
    <canvas #canvas [hidden]="fallback()"></canvas>
    @if(fallback()){<app-phase-disc [frame]="frame()" [shade]="earthshine()" [style.filter]="'brightness('+brightness()+')'"/>}
  `,
  styles:[':host{display:block;position:relative;aspect-ratio:1}canvas,app-phase-disc{position:absolute;inset:0;width:100%;height:100%}']
})
export class LunarSurfaceComponent {
  readonly frame=input.required<LunarFrame>();
  readonly brightness=input(1);
  readonly earthshine=input(true);
  readonly fallback=model(false);
  private readonly canvas=viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly ready=signal(false);
  private renderer?:THREE.WebGLRenderer;
  private texture?:THREE.Texture;
  private observer?:ResizeObserver;
  private closed=false;

  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.OrthographicCamera(-1.03,1.03,1.03,-1.03,.1,10);
  private readonly uniforms={
    source:{value:new THREE.Vector3()},pole:{value:new THREE.Vector3()},prime:{value:new THREE.Vector3()},
    glow:{value:0},gain:{value:1},surface:{value:null as THREE.Texture|null},mapped:{value:false}
  };
  private readonly material=new THREE.ShaderMaterial({
    uniforms:this.uniforms,
    vertexShader:`varying vec3 localNormal;
      void main(){localNormal=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 localNormal;
      uniform vec3 source,pole,prime;
      uniform float glow,gain;
      uniform sampler2D surface;
      uniform bool mapped;
      void main(){
        vec3 n=normalize(localNormal);
        vec3 east=cross(pole,prime);
        vec2 st=vec2(.5+atan(dot(n,east),dot(n,prime))/6.283185307,.5+asin(clamp(dot(n,pole),-1.,1.))/3.141592654);
        vec3 albedo=mapped?texture2D(surface,st).rgb:vec3(.62);
        float incidence=max(dot(n,source),0.);
        float diffuse=incidence/(incidence+max(n.z,0.)+.0005);
        vec3 direct=vec3(1.,.958,.88)*diffuse*2.55;
        vec3 reflected=vec3(.68,.78,1.)*glow*(.55+.45*n.z);
        gl_FragColor=vec4(albedo*(direct+reflected)*gain,1.);
        #include <colorspace_fragment>
      }`
  });
  private readonly mesh=new THREE.Mesh(new THREE.SphereGeometry(1,240,144),this.material);
  constructor(){
    afterNextRender(()=>{
      const canvas=this.canvas().nativeElement;
      try{
        this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
        this.camera.position.z=3;
        this.scene.add(this.mesh);
        canvas.addEventListener('webglcontextlost',()=>this.fallback.set(true));
        this.observer=new ResizeObserver(()=>this.resize());
        this.observer.observe(canvas.parentElement!);
        this.texture=new THREE.TextureLoader().load('atlas/lroc_color_2k.jpg',tex=>{
          if(this.closed){tex.dispose();return;}
          tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=THREE.RepeatWrapping;
          this.uniforms.surface.value=tex;this.uniforms.mapped.value=true;
          this.draw();
        });
        this.resize();this.ready.set(true);
      }catch{this.fallback.set(true);}
    });
    effect(()=>{
      if(!this.ready())return;
      const f=this.frame(),u=this.uniforms;
      u.source.value.copy(f.source);u.prime.value.copy(f.prime);u.pole.value.copy(f.pole);
      u.glow.value=this.earthshine()?Math.pow(1-f.fraction,3)*.046:0;
      u.gain.value=this.brightness();
      this.draw();
    });
  }
  private resize(){
    const size=Math.max(320,Math.min(1536,Math.round(this.canvas().nativeElement.clientWidth*devicePixelRatio*1.6)));
    this.renderer?.setSize(size,size,false);this.draw();
  }
  private draw(){if(!this.closed)this.renderer?.render(this.scene,this.camera);}
  ngOnDestroy(){
    this.closed=true;this.observer?.disconnect();this.texture?.dispose();this.mesh.geometry.dispose();
    this.material.dispose();this.renderer?.dispose();
  }
}

@Component({
  selector:'app-lunar-view',imports:[LunarSurfaceComponent],
  template:`
    <div class="viewport" #surface [style.background]="sky()" [attr.data-air]="air()"
      [attr.data-mode]="mode()" (pointerdown)="start($event)" (pointermove)="drag($event)"
      (pointerup)="release()" (pointercancel)="release()" (lostpointercapture)="release()"
      (wheel)="wheel($event)" [attr.aria-label]="ui.label('Hilal simulator')">
      <div class="stars" [style.opacity]="darkness()"></div>
      <div class="disc" [style.transform]="'scale('+scale()+') rotate('+rotation()+'deg)'">
        <app-lunar-surface [frame]="frame()" [earthshine]="earthshine()" [brightness]="brightness()" [(fallback)]="fallback"/>
      </div>
      <div class="veil"></div>
      <div class="reticle"></div>
      <div class="reading"><bdi>{{ui.angle(frame().azimuth)}} · {{ui.angle(frame().altitude)}}</bdi>
        @if(frame().altitude<0){<strong>{{ui.label('Below horizon')}}</strong>}
        @if(frame().solarAltitude>=0){<strong>{{ui.label('Daylight')}}</strong>}
      </div>
      <div class="bottom"><span>{{fallback()?'2D':'3D'}} · {{ui.label('Illustration')}}</span>
        <bdi>×{{ui.number(scale(),2)}} · {{ui.angle(rotation(),0)}}</bdi></div>
    </div>`,
  styles:[`
    :host{display:block;min-width:0}
    .viewport{isolation:isolate;position:relative;display:grid;place-items:center;min-height:320px;aspect-ratio:1.1;overflow:hidden;cursor:grab;touch-action:pan-y;border-radius:20px;border:1px solid #8aafe633}
    .viewport:active{cursor:grabbing}.viewport>*{pointer-events:none}
    .stars,.veil,.reticle{position:absolute;inset:0}
    .stars{background-image:radial-gradient(#d6e2ffab .6px,transparent 1.1px),radial-gradient(#f2c6a8 .5px,transparent 1px),radial-gradient(#a8cfff66 .5px,transparent 1px);background-size:113px 89px,187px 207px,43px 57px}
    .disc{width:min(72%,54vh);aspect-ratio:1;position:relative;filter:drop-shadow(0 0 22px #d9eaff1a)}
    app-lunar-surface{position:absolute;width:100%;height:100%}
    .reticle{box-shadow:inset 0 0 80px #01051366}
    [data-mode="1"] .reticle{background:radial-gradient(circle,#0000 44%,#000a 48%,#01040d 50%)}
    [data-mode="2"] .reticle{background:radial-gradient(circle,#0000 55%,#000d 60%)}
    [data-mode="3"] .reticle{inset:12%;border:1px solid #e4edff50;background:repeating-linear-gradient(90deg,#fff2 0 1px,transparent 1px 33.33%),repeating-linear-gradient(0deg,#fff2 0 1px,transparent 1px 33.33%)}
    [data-air="1"] .veil,[data-air="2"] .veil{background:radial-gradient(ellipse at 50% 38%,#bac8d7aa,transparent 43%),radial-gradient(ellipse at 10% 72%,#e0e9ee,transparent 40%),radial-gradient(ellipse at 80% 64%,#ced0dfcc,transparent 33%);opacity:.44}
    [data-air="2"] .veil{opacity:.96;background-color:#718197bd;backdrop-filter:blur(7px)}
    [data-air="3"] .veil{background:linear-gradient(#bcd2db33,#f4dbc5a8);backdrop-filter:blur(2px)}
    [data-air="4"] .veil{background:linear-gradient(#bf804644,#ea9b5cbb);backdrop-filter:contrast(.7)}
    [data-air="5"] .veil{background:radial-gradient(ellipse at 40% 115%,#ffb763ee,#efa4aa55,transparent 84%)}
    .reading,.bottom{position:absolute;inset-inline:12px;display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:4px;color:white;font-size:12px}
    .reading{top:12px}.bottom{bottom:12px}.reading>*,.bottom>*{padding:5px 8px;background:#071124cc;border-radius:8px}.reading strong{color:#ffde9a}
  `]
})
export class LunarViewComponent {
  readonly ui=inject(LunarisText);
  readonly frame=input.required<LunarFrame>();
  readonly air=input(0);
  readonly mode=input(0);
  readonly rotation=model(0);
  readonly zoom=model(1);
  readonly brightness=input(1);
  readonly earthshine=input(true);
  readonly scale=computed(()=>this.zoom()*[.63,.86,1.23,1][this.mode()]*this.frame().diameter/31);
  readonly darkness=computed(()=>Math.min(1,Math.max(0,-this.frame().solarAltitude/13)));
  readonly sky=computed(()=>{
    const d=this.darkness();
    const sun=this.frame().solarAltitude;
    const haze=Math.max(0,1-Math.abs(sun+3)/10);
    return 'radial-gradient(ellipse at 30% 120%,rgba(244,146,78,'+haze+'),transparent 72%),linear-gradient(hsl(222,58%,'+(32-28*d)+'%),hsl(211,50%,'+(62-51*d)+'%))';
  });
  readonly fallback=signal(false);
  private pointer?:{id:number;x:number;angle:number};
  start(e:PointerEvent){
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.pointer={id:e.pointerId,x:e.clientX,angle:this.rotation()};
  }
  drag(e:PointerEvent){
    if(this.pointer?.id!==e.pointerId)return;
    this.rotation.set(Math.round((this.pointer.angle+e.clientX-this.pointer.x+540)%360)-180);
  }
  release(){this.pointer=undefined;}
  wheel(e:WheelEvent){
    if(e.ctrlKey)return;
    e.preventDefault();
    this.zoom.set(Math.max(.4,Math.min(3,this.zoom()-Math.sign(e.deltaY)*.1)));
  }
}

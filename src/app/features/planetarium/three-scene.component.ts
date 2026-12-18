import { Component, ElementRef, afterNextRender, effect, inject, input, output, signal, viewChild } from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PlanetariumService, World, Vec } from './planetarium.service';
import { radii } from '../../core/body-facts';
import { KM_PER_AU, Rotation_EQJ_ECL } from 'astronomy-engine';
import { getJson, record } from '../../core/remote';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { VoiceService } from '../voice/voice.service';

class CameraController {
  readonly camera=new THREE.PerspectiveCamera(45,1,.00001,5000);
  readonly controls:OrbitControls;
  private previous=new THREE.Vector3();
  tracking='Soleil';
  constructor(canvas:HTMLCanvasElement) {
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.maxDistance=1600;
    this.controls.minDistance=.0002;
    this.controls.screenSpacePanning=true;
    this.reset();
  }
  reset() {
    this.tracking='Soleil';
    this.previous.set(0,0,0);
    this.controls.target.set(0,0,0);
    this.camera.position.set(140,480,640);
    this.controls.update();
  }
  follow(point:THREE.Vector3,name:string,size:number) {
    this.tracking=name;
    this.controls.target.copy(point);
    this.previous.copy(point);
    this.camera.position.copy(point).add(new THREE.Vector3(2,3,6).multiplyScalar(size));
    this.controls.update();
  }
  update(meshes:Map<string,THREE.Mesh>) {
    const pos=meshes.get(this.tracking)?.position;
    if(!pos)return;
    const delta=pos.clone().sub(this.previous);
    this.previous.copy(pos);
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.update();
  }
  translate(right:number,up:number,forward:number) {
    this.tracking='';
    const step=this.controls.getDistance()*.18;
    const delta=new THREE.Vector3(right,up,-forward).applyQuaternion(this.camera.quaternion).multiplyScalar(step);
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.update();
  }
}

class CelestialBodyRenderer {
  readonly scene=new THREE.Scene();
  readonly meshes=new Map<string,THREE.Mesh>();
  private readonly sphere=new THREE.SphereGeometry(1,48,32);
  private readonly paths=new THREE.Group();
  private last?:Vec[];
  private stars?:THREE.Points;
  async background(signal:AbortSignal) {
    const data=await getJson(new URL('catalog/sky.json',document.baseURI).href,signal);
    signal.throwIfAborted();
    if(!record(data)||!Array.isArray(data['stars']))return;
    const vectors:THREE.Vector3[]=[],colors:number[]=[];
    const matrix=Rotation_EQJ_ECL().rot;
    for(const star of data['stars']){
      if(!record(star)||!Array.isArray(star['xy'])||typeof star['mag']!=='number')continue;
      const [ra,dec]=star['xy'].map((angle:number)=>angle*Math.PI/180);
      const x=Math.cos(dec)*Math.cos(ra),y=Math.cos(dec)*Math.sin(ra),z=Math.sin(dec);
      const axis=(i:number)=>matrix[0][i]*x+matrix[1][i]*y+matrix[2][i]*z;
      vectors.push(new THREE.Vector3(axis(0),axis(2),-axis(1)).multiplyScalar(4000));
      const intensity=Math.min(1,Math.pow(10,-.21*star['mag']));
      colors.push(intensity*.78,intensity*.87,intensity);
    }
    const geometry=new THREE.BufferGeometry().setFromPoints(vectors);
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    this.stars=new THREE.Points(geometry,new THREE.PointsMaterial({
      size:1.45,sizeAttenuation:false,transparent:true,opacity:.8,vertexColors:true,depthWrite:false
    }));
    this.scene.add(this.stars);
  }
  private readonly halo=new THREE.Mesh(new THREE.RingGeometry(1.25,1.31,64),
    new THREE.MeshBasicMaterial({color:0x97d9ff,transparent:true,opacity:.85,side:THREE.DoubleSide}));
  constructor() {
    const light=new THREE.PointLight(0xfff2d6,3.5,0,0);
    this.scene.add(light,new THREE.AmbientLight(0x9aafff,.45),this.paths,this.halo);
  }
  update(bodies:World[],linear:boolean,orbits:Vec[][],visible:boolean) {
    for(const p of bodies) {
      let mesh=this.meshes.get(p.name);
      if(!mesh) {
        const material=p.parent ? new THREE.MeshStandardMaterial({color:p.color,roughness:.85}) :
          new THREE.MeshBasicMaterial({color:0xffd386});
        mesh=new THREE.Mesh(this.sphere,material);
        mesh.name=p.name;
        this.meshes.set(p.name,mesh);
        this.scene.add(mesh);
        if(p.name==='Saturne') {
          const rings=new THREE.Mesh(new THREE.RingGeometry(1.25,2.12,96),
            new THREE.MeshBasicMaterial({color:0xeac78c,side:THREE.DoubleSide,transparent:true,opacity:.64}));
          rings.rotation.x=1.12;
          mesh.add(rings);
        }
      }
      mesh.position.set(p.x,p.z,-p.y);
      mesh.scale.setScalar(linear ? radii[p.name]*11/KM_PER_AU : p.radius);
    }
    this.paths.visible=visible;
    if(orbits[0]===this.last)return;
    this.last=orbits[0];
    this.paths.children.forEach(obj=>this.disposeObject(obj));
    this.paths.clear();
    for(const path of orbits){
      const line=new THREE.BufferGeometry().setFromPoints(path.map(p=>new THREE.Vector3(p.x,p.z,-p.y)));
      this.paths.add(new THREE.Line(line,new THREE.LineBasicMaterial({color:0x759ae1,opacity:.48,transparent:true})));
    }
  }
  highlight(name:string,camera:THREE.Camera) {
    this.stars?.position.copy(camera.position);
    const target=this.meshes.get(name);
    this.halo.visible=!!target;
    if(!target)return;
    this.halo.position.copy(target.position);
    this.halo.quaternion.copy(camera.quaternion);
    this.halo.scale.setScalar(Math.max(target.scale.x,camera.position.distanceTo(target.position)*.009));
  }
  private disposeObject(obj:THREE.Object3D) {
    if(obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points){
      if(obj.geometry!==this.sphere)obj.geometry.dispose();
      const materials=Array.isArray(obj.material)?obj.material:[obj.material];
      materials.forEach(m=>m.dispose());
    }
  }
  dispose(){this.scene.traverse(obj=>this.disposeObject(obj));this.sphere.dispose();}
}

@Component({
  selector:'app-three-scene',
  template:`
    <div class="universe">
      <canvas #canvas aria-label="Simulation orbitale Three.js" (pointerdown)="start($event)" (pointerup)="pick($event)"
        (webglcontextlost)="failed.emit()"></canvas>
      @for(label of labels();track label.name){
        <button class="marker" [style.left.px]="label.x" [style.top.px]="label.y"
          [class.chosen]="label.name===selected()" (click)="selectBody.emit(label.name)">{{ label.name }}</button>
      }
      <div class="tag">{{ linear()?'Échelle linéaire · tailles et distances':'Échelle pédagogique' }} · {{ anchor() || 'Libre' }}</div>
      <div class="row controls">
        <button (click)="reset()">Recentrer</button><button (click)="follow()">Suivre {{ selected() }}</button>
        <button aria-label="Zoom avant" (click)="zoom(.7)">+</button><button aria-label="Zoom arrière" (click)="zoom(1.4)">−</button>
        <button [attr.aria-pressed]="free()" (click)="free.set(!free())">Vol libre</button>
      </div>
    </div>
    @if(free()){
      <div class="row"><button (click)="travel(0,0,1)">Avancer</button><button (click)="travel(0,0,-1)">Reculer</button>
      <button (click)="travel(-1,0,0)">Gauche</button><button (click)="travel(1,0,0)">Droite</button>
      <button (click)="travel(0,1,0)">Monter</button><button (click)="travel(0,-1,0)">Descendre</button></div>
    }
    <small>Glisser pour tourner · clic droit pour déplacer · molette ou pincement pour zoomer.
      @if(linear()){Les corps peuvent être plus petits qu’un pixel. Sélectionnez un astre puis « Suivre ».}
      Le cercle bleu indique la sélection. Couleurs et anneaux illustratifs.
      <a href="catalog/LICENSE.txt" target="_blank" rel="noopener">Fond stellaire · D3-Celestial</a></small>`,
  styles:[`.universe{position:relative;overflow:hidden;border-radius:22px;border:1px solid #8198ef4d;
    background:radial-gradient(ellipse,#122344,#060b1c 62%,#030712)}
    canvas{display:block;width:100%;height:clamp(380px,60vh,850px);touch-action:none}
    .controls,.tag{position:absolute;left:14px;right:14px;bottom:14px}.tag{top:14px;bottom:auto;right:auto;pointer-events:none}
    .marker{position:absolute;transform:translate(-50%,-100%);color:#c1d7ff;border:none;background:#091023aa;
      font:12px 'DM Mono',monospace;min-height:0;padding:3px 6px;white-space:nowrap}
    .marker.chosen{color:#fff;border:1px solid #74abee;background:#1f4076b5}
    .row{margin-top:8px}`]
})
export class ThreeSceneComponent {
  readonly time=input.required<number>();
  readonly selected=input.required<string>();
  readonly linear=input(false);
  readonly orbits=input(true);
  readonly selectBody=output<string>();
  readonly failed=output<void>();
  readonly free=signal(false);
  readonly anchor=signal('Soleil');
  private readonly canvas=viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly engine=inject(PlanetariumService);
  private readonly ready=signal(false);
  private readonly objects=new CelestialBodyRenderer();
  private readonly abort=new AbortController();
  readonly labels=signal<{name:string;x:number;y:number}[]>([]);
  private camera!:CameraController;
  private renderer?:THREE.WebGLRenderer;
  private resize?:ResizeObserver;
  private pointer?:[number,number];
  private previousScale=false;
  constructor(){
    inject(VoiceService).actions.pipe(takeUntilDestroyed()).subscribe(action=>{
      if(!this.ready())return;
      if(action==='reset')this.reset();
      if(action==='zoom'||action==='out')this.zoom(action==='zoom' ? .7 : 1.4);
    });
    afterNextRender(()=>{
      try {
        const canvas=this.canvas().nativeElement;
        const renderer=this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,logarithmicDepthBuffer:true});
        renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        this.camera=new CameraController(canvas);
        this.camera.controls.addEventListener('change',this.draw);
        this.resize=new ResizeObserver(()=>{
          const {clientWidth:w,clientHeight:h}=canvas;
          if(!w||!h)return;
          renderer.setSize(w,h,false);
          this.camera.camera.aspect=w/h;
          this.camera.camera.updateProjectionMatrix();
          this.draw();
        });
        this.resize.observe(canvas);
        this.ready.set(true);
        void this.objects.background(this.abort.signal).then(()=>{if(!this.abort.signal.aborted)this.draw();}).catch(()=>{});
      }catch{this.failed.emit();}
    });
    effect(()=>{
      if(!this.ready())return;
      const linear=this.linear(),t=this.time();
      if(this.previousScale!==linear)this.reset();
      this.previousScale=linear;
      this.objects.update(this.engine.positions(t,linear),linear,this.engine.orbits(t,linear),this.orbits());
      this.camera.update(this.objects.meshes);
      this.draw();
    });
  }
  private readonly draw=()=>{
    const camera=this.camera.camera;
    this.objects.highlight(this.selected(),camera);
    this.renderer?.render(this.objects.scene,camera);
    const {clientWidth:w,clientHeight:h}=this.canvas().nativeElement;
    const list:{name:string;x:number;y:number}[]=[];
    const sorted=[...this.objects.meshes.values()].sort((a,b)=>Number(b.name===this.selected())-Number(a.name===this.selected()));
    for(const mesh of sorted){
      const p=mesh.position.clone().project(camera);
      if(p.z>1||p.z< -1)continue;
      const pixels=mesh.scale.x*h/(2*Math.tan(camera.fov*Math.PI/360)*mesh.position.distanceTo(camera.position));
      const x=(p.x+1)*w/2,y=(1-p.y)*h/2-Math.max(12,pixels+5);
      if(x<36||x>w-36||y<52||y>h-64||list.some(l=>Math.abs(x-l.x)<85&&Math.abs(y-l.y)<24))continue;
      list.push({name:mesh.name,x,y});
    }
    this.labels.set(list);
  };
  start(e:PointerEvent){this.pointer=[e.clientX,e.clientY];}
  pick(e:PointerEvent){
    if(!this.pointer || Math.hypot(this.pointer[0]-e.clientX,this.pointer[1]-e.clientY)>5 || !this.ready())return;
    const rect=this.canvas().nativeElement.getBoundingClientRect();
    const point=new THREE.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
    const ray=new THREE.Raycaster();
    ray.setFromCamera(point,this.camera.camera);
    const hit=ray.intersectObjects([...this.objects.meshes.values()],false)[0];
    if(hit)this.selectBody.emit(hit.object.name);
  }
  follow(){
    const mesh=this.objects.meshes.get(this.selected());
    if(mesh){
      this.camera.follow(mesh.position,mesh.name,mesh.scale.x);
      this.anchor.set(mesh.name);
    }
  }
  travel(x:number,y:number,z:number){
    this.anchor.set('');this.camera.translate(x,y,z);
  }
  reset(){this.camera.reset();this.free.set(false);this.anchor.set('Soleil');}
  zoom(factor:number){
    const {camera,controls}=this.camera;
    camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target);
    controls.update();
  }
  ngOnDestroy(){
    this.abort.abort();
    this.resize?.disconnect();
    this.camera?.controls.dispose();
    this.objects.dispose();
    this.renderer?.dispose();
  }
}

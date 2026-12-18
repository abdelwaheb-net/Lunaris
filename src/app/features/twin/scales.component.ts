import { Component, ElementRef, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { DeepSpaceCatalog } from '../deep-space/catalog';
import { ThreeSceneComponent } from '../planetarium/three-scene.component';
import { PlanetariumService } from '../planetarium/planetarium.service';
import { ArchiveComponent } from '../../shared/archive.component';
import { DocumentInput } from '../../core/workspace';
import { sources } from '../../core/science-data';

interface Dot{x:number;y:number;z:number;color:string;name:string;radius:number}
interface Scenario {host:string;days:number;periodScale:number;points:Dot[]}
@Component({
  selector:'app-scales',imports:[ThreeSceneComponent,RouterLink,ArchiveComponent],providers:[PlanetariumService],
  template:`
    <section class="panel stack">
      <div class="row">
        @for(tab of modes;track tab){<button (click)="mode.set(tab);failure.set(false)" [attr.aria-pressed]="mode()===tab">{{ tab }}</button>}
      </div>
      @if(mode()===modes[0]){
        <p>Éphémérides calculées à l’instant du jumeau. Géométrie pédagogique, tailles et distances amplifiées.</p>
        <app-three-scene [time]="at()" [selected]="body()" (selectBody)="body.set($event)" (failed)="failure.set(true)"/>
        <a routerLink="/planetarium" [queryParams]="{astre:body()}">Ouvrir {{ body() }} dans le simulateur complet →</a>
      } @else if(mode()===modes[1]){
        <div class="grid">
          <label>Système<select #star (change)="host.set(star.value);base.set(null)">
            @for(name of hosts();track name){<option [selected]="name===host()">{{ name }}</option>}</select></label>
          <label>Temps écoulé · {{ days() }} jours<input #t type="range" min="0" max="400" step=".1" [value]="days()" (input)="days.set(+t.value)"></label>
          <label>Facteur hypothétique des périodes · {{ factor() }}<input #f type="range" min=".5" max="2" step=".01" [value]="factor()" (input)="factor.set(+f.value)"></label>
        </div>
        <p>Scénario hypothétique. Orbites circulaires coplanaires à phase initiale nulle, périodes et demi-grands axes NASA PSCompPars.
          Taille des marqueurs illustrative. Le facteur modifie les périodes seules et ne décrit pas une solution gravitationnelle complète.</p>
        <div class="row"><button (click)="base.set(scenario())">Figer comme référence</button>
          @if(base();as a){<button (click)="base.set(null)">Retirer la référence · {{ a.days }} j × {{ a.periodScale }}</button>}</div>
      } @else {
        <label>Catalogue<select #family (change)="type.set(family.value);focus.set('')"><option value="">Toutes les familles</option>
          @for(t of sky.types;track t){<option [selected]="type()===t">{{ t }}</option>}</select></label>
        <label>Cible<select #target (change)="focus.set(target.value)"><option value="">Choisir une direction</option>
          @for(o of objects();track o.name){<option [value]="o.name" [selected]="focus()===o.name">{{ o.name }} · {{ o.alias }}</option>}</select></label>
        <small>Sphère de directions J2000 · tous les objets à rayon égal. Aucune profondeur physique déduite. Cyan pour les galaxies, violet pour les amas, blanc pour les autres classes.</small>
        @if(focus()){<a routerLink="/espace-profond" [queryParams]="{objet:focus()}">Fiche et images de {{ focus() }} →</a>}
      }
      <canvas #view [hidden]="mode()===modes[0]||failure()" aria-label="Scène tridimensionnelle, rotation par glissement et zoom à la molette"></canvas>
      @if(failure()){<small>Rendu WebGL indisponible. <a routerLink="/espace-profond">Carte équatoriale →</a></small>}
      @if(mode()===modes[1]){
        <div class="table"><table><thead><tr><th>Planète</th><th>Rayon orbital · ua</th><th>Angle simulé</th><th>Angle de référence</th></tr></thead>
          <tbody>@for(p of scenario().points;track p.name;let i=$index){<tr><td>{{ p.name }}</td><td>{{ p.radius }}</td><td>{{ angle(p) }}</td>
            <td>{{ angle(base()?.points?.[i]) }}</td></tr>} @empty {<tr><td colspan="4">Axes ou périodes absents.</td></tr>}</tbody></table></div>
        <small>Marqueurs violets · référence. Glisser pour tourner, molette pour zoomer.</small>
        @if(scenario().points.length){<app-archive [capture]="capture"/>}
      }
    </section>`,
  styles:[`canvas{width:100%;height:clamp(310px,52vh,650px);background:radial-gradient(ellipse,#121e3a,#030512);border-radius:18px;touch-action:none}`]
})
export class ScalesComponent{
  readonly at=input.required<number>();
  readonly db=inject(ExoplanetsService);
  readonly sky=inject(DeepSpaceCatalog);
  readonly modes=['Système solaire','Systèmes stellaires','Galaxies, amas et étoiles'];
  readonly mode=signal(this.modes[0]);
  readonly body=signal('Terre');
  readonly hosts=computed(()=>[...new Set(this.db.all().map(p=>p.host))].sort());
  readonly host=signal(this.db.current().host);
  readonly days=signal(1);
  readonly factor=signal(1);
  readonly type=signal('');
  readonly focus=signal('');
  readonly failure=signal(false);
  readonly base=signal<Scenario|null>(null);
  readonly objects=computed(()=>this.sky.search('',this.type()));
  readonly scenario=computed<Scenario>(()=>{
    const host=this.host(),days=this.days(),periodScale=this.factor();
    const points=this.db.all().flatMap((p):Dot[]=>{
      if(p.host!==host||!p.axis||p.axis<=0||p.axisLimited||!p.period||p.period<=0)return [];
      const a=2*Math.PI*days/(p.period*periodScale);
      return [{x:p.axis*Math.cos(a),y:0,z:-p.axis*Math.sin(a),name:p.name,color:'#67f8ed',radius:p.axis}];
    });
    return {host,days,periodScale,points};
  });
  readonly capture=():DocumentInput=>({title:'Simulation · '+this.host(),kind:'Simulation',summary:this.days()+' j × '+this.factor(),
    method:'Mouvement circulaire uniforme à phase initiale nulle',limits:'Périodes modifiées, positions hypothétiques et tailles illustratives.',
    citations:[sources.exoplanets],data:{scenario:this.scenario(),reference:this.base(),catalog:this.db.all().filter(p=>p.host===this.host())}});
  private readonly canvas=viewChild.required<ElementRef<HTMLCanvasElement>>('view');
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(46,1,.01,100);
  private renderer?:THREE.WebGLRenderer;
  private controls?:OrbitControls;
  private resize?:ResizeObserver;
  private readonly draw=()=>this.renderer?.render(this.scene,this.camera);
  angle(p:Dot|undefined){return p?((Math.atan2(-p.z,p.x)*180/Math.PI+360)%360).toFixed(2)+'°':'—';}
  constructor(){
    effect(()=>{
      if(this.mode()===this.modes[0])return;
      try{this.init();this.paint();}catch{this.failure.set(true);}
    });
  }
  private init(){
    if(this.renderer)return;
    const canvas=this.canvas().nativeElement;
    const renderer=this.renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    this.camera.position.set(0,1.6,2.7);
    const controls=this.controls=new OrbitControls(this.camera,canvas);
    controls.minDistance=.5;controls.maxDistance=10;controls.enablePan=false;
    controls.addEventListener('change',this.draw);controls.update();
    this.resize=new ResizeObserver(()=>{
      if(!canvas.clientWidth||!canvas.clientHeight)return;
      this.camera.aspect=canvas.clientWidth/canvas.clientHeight;this.camera.updateProjectionMatrix();
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);this.draw();
    });
    this.resize.observe(canvas);
  }
  private clear(){
    for(const node of this.scene.children){
      if(node instanceof THREE.Points||node instanceof THREE.Line){
        node.geometry.dispose();
        const materials=Array.isArray(node.material)?node.material:[node.material];
        for(const m of materials)m.dispose();
      }
    }
    this.scene.clear();
  }
  private paint(){
    this.clear();
    const dots=(list:THREE.Vector3[],color:string,size:number)=>this.scene.add(new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(list),new THREE.PointsMaterial({color,size,sizeAttenuation:false})));
    if(this.mode()===this.modes[1]){
      const list=this.scenario().points;
      const max=Math.max(.00001,...list.map(p=>p.radius));
      dots([new THREE.Vector3()],'#ffcb6f',15);
      for(const p of list){
        const circle=Array.from({length:129},(_,i)=>new THREE.Vector3(Math.cos(i*Math.PI/64),0,Math.sin(i*Math.PI/64)).multiplyScalar(p.radius/max));
        this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(circle),new THREE.LineBasicMaterial({color:'#445480'})));
      }
      const positions=(arr:Dot[])=>arr.map(p=>new THREE.Vector3(p.x,0,p.z).multiplyScalar(1/max));
      if(this.base())dots(positions(this.base()!.points),'#c09bff',13);
      dots(positions(list),'#67f8ed',9);
    }else{
      const groups=new Map<string,THREE.Vector3[]>();
      for(const obj of this.objects()){
        const ra=obj.ra*Math.PI/180,dec=obj.dec*Math.PI/180;
        const point=new THREE.Vector3(Math.cos(dec)*Math.cos(ra),Math.sin(dec),-Math.cos(dec)*Math.sin(ra));
        const color=obj.type==='Galaxie'?'#69edff':obj.type.startsWith('Amas')?'#bd8eff':'#e4efff';
        const points=groups.get(color)??[];points.push(point);groups.set(color,points);
        if(obj.name===this.focus()){
          dots([point],'#ffb548',16);
          this.camera.position.copy(point).multiplyScalar(2.2);this.controls?.update();
        }
      }
      for(const [color,list] of groups)dots(list,color,color==='#e4efff'?3:8);
    }
    this.draw();
  }
  ngOnDestroy(){this.clear();this.resize?.disconnect();this.controls?.dispose();this.renderer?.dispose();}
}

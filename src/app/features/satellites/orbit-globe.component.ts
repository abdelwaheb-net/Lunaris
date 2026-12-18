import { Component, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { OrbitalTrack } from './satellites.service';
import { LocationService } from '../../core/location.service';
import type { MapPoint } from '../../shared/earth-map.component';
import type { OrbitRenderer } from './globe-renderer';

interface Marker{lat:number;lon:number;height:number;size:number;color:string;name?:string}
export interface GlobeFrame{
  markers:Marker[];time:number;lights:boolean;air:boolean;base:boolean;arc:ReturnType<OrbitalTrack['arc']>;
}
@Component({
  selector:'app-orbit-globe',
  template:`
    <section class="stack">
      <div class="row">
        @for(layer of availableLayers();track layer){<button [attr.aria-pressed]="enabled().includes(layer)" (click)="toggle(layer)">{{ layer }}</button>}
      </div>
      <div class="stage">
        <div #host class="surface" aria-label="Globe 3D terrestre interactif"></div>
        <span class="badge mono">{{ count() }} objets du groupe · {{ track.groupName()||'aucun groupe chargé' }}</span>
        @if(!renderer()){<p role="status">{{ failed()?'Globe WebGL indisponible. Utilisez la carte 2D.':'Chargement du globe…' }}</p>}
      </div>
      <div class="row">
        @if(count()){<button (click)="wide()">Voir tout le groupe</button>}
        <button (click)="site()">Survol du site</button>
        <button [disabled]="!position()" (click)="center()">Centrer {{ track.object().name }}</button>
        <small>Cyan · SGP4, trajectoire future dans le repère terrestre. Violet · groupe. Rose · site. @if(field().length){Vert · prévision OVATION.}</small>
      </div>
      <small>Atmosphère illustrative, éclairage calculé. Les marqueurs sont agrandis. @if(field().length){Les points auroraux représentent une grille au sol, sans altitude physique.}</small>
    </section>`,
  styles:[`.stage{height:clamp(320px,55dvh,720px);position:relative;isolation:isolate;border-radius:20px;overflow:hidden;background:#030916}
    .surface{position:absolute;inset:0}.stage p{position:relative;text-align:center;top:45%}
    .badge{position:absolute;top:14px;left:14px;font-size:12px;padding:7px 12px;background:#050b22ce;border:1px solid #568bac70;border-radius:9px;color:#bcd2ff;pointer-events:none}`]
})
export class OrbitGlobeComponent{
  readonly time=input.required<number>();
  readonly field=input<MapPoint[]>([]);
  readonly track=inject(OrbitalTrack);
  private readonly place=inject(LocationService).selected;
  readonly layers=['Satellite','Trajectoire','Groupe','Site','Jour / nuit','Atmosphère','Aurores','Géographie'];
  readonly availableLayers=computed(()=>this.field().length?this.layers:this.layers.filter(layer=>layer!=='Aurores'));
  readonly enabled=signal(this.layers.slice());
  readonly failed=signal(false);
  readonly renderer=signal<OrbitRenderer|null>(null);
  private readonly host=viewChild.required<ElementRef<HTMLElement>>('host');
  private closed=false;
  readonly position=computed(()=>this.track.at(this.time()));
  private readonly group=computed(()=>this.track.constellation(this.time()));
  readonly count=computed(()=>this.group().length);
  toggle(layer:string){this.enabled.update(list=>list.includes(layer)?list.filter(l=>l!==layer):[...list,layer]);}
  wide(){const p=this.place();this.renderer()?.center(p.latitude,p.longitude,Math.max(24000000,...this.group().map(o=>(6378+o.altitude)*3100)));}
  site(){const p=this.place();this.renderer()?.center(p.latitude,p.longitude,16500000);}
  center(){const p=this.position();if(p)this.renderer()?.center(p.coord[0],p.coord[1],p.altitude*1000+15000000);}
  constructor(){
    afterNextRender(async()=>{
      Object.assign(window,{CESIUM_BASE_URL:new URL('cesium/',document.baseURI).href});
      try{
        const {OrbitRenderer}=await import('./globe-renderer');
        if(this.closed)return;
        this.renderer.set(new OrbitRenderer(this.host().nativeElement));
        if(this.position())this.center();else this.site();
      }catch{if(!this.closed)this.failed.set(true);}
    });
    effect(()=>{
      const engine=this.renderer();if(!engine)return;
      const show=(i:number)=>this.enabled().includes(this.layers[i]),p=this.position(),site=this.place();
      const markers:Marker[]=[];
      if(show(0)&&p)markers.push({lat:p.coord[0],lon:p.coord[1],height:p.altitude*1000,size:11,name:this.track.object().name,color:'#71faff'});
      if(show(2))for(const o of this.group()){
        if(show(0)&&p&&o.id===this.track.object().id)continue;
        markers.push({lat:o.coord[0],lon:o.coord[1],height:o.altitude*1000,size:6,color:'#bb95ff'});
      }
      if(show(3))markers.push({lat:site.latitude,lon:site.longitude,height:100,size:9,name:site.city,color:'#ff8ace'});
      if(show(6))for(const a of this.field())markers.push({lat:a.coordinates[0],lon:a.coordinates[1],height:100,size:a.radius??4,color:a.color??'#72ffbd'});
      engine.paint({time:this.time(),markers,lights:show(4),air:show(5),base:show(7),arc:show(1)?this.track.arc(this.time()):[]});
    });
  }
  ngOnDestroy(){this.closed=true;this.renderer()?.destroy();}
}

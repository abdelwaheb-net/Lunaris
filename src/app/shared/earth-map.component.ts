import { Component, ElementRef, afterNextRender, effect, input, output, signal, viewChild } from '@angular/core';
import * as L from 'leaflet';
import { inject, untracked } from '@angular/core';
import { LunarisText } from '../core/lunaris-text';

export type Pair = [number,number];
export interface MapCell { center: Pair; halfSize: number; color: string }
export interface MapPoint { coordinates:Pair; name:string; color?:string; radius?:number }
@Component({
  selector:'app-earth-map',
  template:`
    <div #surface class="map-frame" dir="ltr" [attr.aria-label]="ui.t('Carte terrestre interactive','Interactive world map','خريطة العالم التفاعلية')"></div>
    @if (failed()) {<small class="error">{{ui.t('Fond de carte partiellement indisponible.','Some map tiles are unavailable.','بعض أجزاء الخريطة غير متاحة.')}}</small>}
    @else if (loading()) {<small>{{ui.loading}}</small>}`,
  styles:[':host {display:block;min-width:0}']
})
export class EarthMapComponent {
  readonly ui=inject(LunarisText);
  readonly cells=input<MapCell[]|null>(null);
  readonly points=input<MapPoint[]>([]);
  readonly path=input<Pair[]>([]);
  readonly shade=input<Pair[]>([]);
  readonly focus=input<Pair>([18,0]);
  readonly zoom=input(2);
  readonly night=input(false);
  readonly pick=output<Pair>();
  readonly ready=output<L.Map>();
  readonly failed=signal(false);
  readonly loading=signal(true);
  private readonly surface=viewChild.required<ElementRef<HTMLElement>>('surface');
  private readonly instance=signal<L.Map|null>(null);
  private observer?:ResizeObserver;

  constructor() {
    afterNextRender(()=>{
      const el=this.surface().nativeElement;
      const grid=this.cells()!==null;
      const map=L.map(el,{worldCopyJump:!grid,minZoom:grid?1:2,
        maxBounds:grid?[[-86,-180],[86,180]]:undefined}).setView(this.focus(),this.zoom());
      map.on('click',e=>{const p=e.latlng.wrap();this.pick.emit([p.lat,p.lng]);});
      this.observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));
      this.observer.observe(el);
      this.instance.set(map);
      this.ready.emit(map);
    });
    effect(clear=>{
      const map=this.instance(), cells=this.cells();
      if(!map || !cells?.length)return;
      const layer=L.layerGroup().addTo(map);
      const pane=map.getPane('visibility') ?? map.createPane('visibility');
      pane.style.zIndex='390';
      pane.style.pointerEvents='none';
      const renderer=L.canvas({padding:0.2,pane:'visibility'}).addTo(map);
      for(const {center:[lat,lon],halfSize:r,color} of cells){
        L.rectangle([[lat-r,lon-r],[lat+r,lon+r]],{renderer,stroke:false,fillColor:color,
          fillOpacity:.50,interactive:false}).addTo(layer);
      }
      clear(()=>{layer.remove();renderer.remove();});
    });
    effect(()=>{
      const map=this.instance();
      if(map) map.setView(this.focus(),this.zoom());
    });
    effect(clear=>{
      const map=this.instance();
      if(!map)return;
      this.failed.set(false); this.loading.set(true);
      const tiles=this.night()
        ? L.tileLayer.wms('https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi',{
            layers:'VIIRS_CityLights_2012',format:'image/jpeg',version:'1.1.1',maxNativeZoom:8,maxZoom:18,
            attribution:'<a href="https://www.earthdata.nasa.gov/">NASA EOSDIS / GIBS · VIIRS 2012</a>'})
        : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,noWrap:untracked(this.cells)!==null,
            attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'});
      tiles.on('load',()=>this.loading.set(false)).on('tileerror',()=>this.failed.set(true)).addTo(map);
      clear(()=>{tiles.off();tiles.remove();});
    });
    effect(clear=>{
      const map=this.instance();
      if(!map) return;
      const group=L.layerGroup().addTo(map);
      const shade=this.shade();
      if(shade.length)L.polygon(shade,{stroke:false,fillColor:'#020a2b',fillOpacity:.61,interactive:false}).addTo(group);
      for (const p of this.points()) {
        const label=document.createElement('span');
        label.textContent=p.name;
        const marker=L.circleMarker(p.coordinates,{color:p.color ?? '#6a4be7',fillOpacity:.85,weight:2,radius:p.radius ?? 6})
          .bindTooltip(label).addTo(group);
        if(untracked(this.cells)!==null){
          // A marker has exact coordinates. A second, bubbled map click would
          // replace them with the position of the pointer and navigate twice.
          marker.options.bubblingMouseEvents=false;
          marker.on('click',()=>this.pick.emit(p.coordinates));
        }
      }
      const segments:Pair[][]=[];
      for(const p of this.path()){
        const prev=segments.at(-1)?.at(-1);
        if(!prev || Math.abs(p[1]-prev[1])>180) segments.push([]);
        segments[segments.length-1].push(p);
      }
      if(segments.length) L.polyline(segments,{color:'#2362f4',weight:3}).addTo(group);
      clear(()=>{group.remove();});
    });
  }
  ngOnDestroy(){this.observer?.disconnect();this.instance()?.remove();}
}

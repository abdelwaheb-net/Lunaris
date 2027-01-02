import { Component, computed, effect, inject, input } from '@angular/core';
import * as L from 'leaflet';
import { Scan } from './terrain-elevation.service';
import { bearing, destination, R, rad } from './geodesy';
import { HilalHorizonService } from './hilal-horizon.service';

// Project pixel centres to the same polar grid as the section. A missing
// sector stays transparent. The colours show relative heights in this scan.
function relief(scan:Scan){
  const size=384,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  const image=ctx.createImageData(size,size),pixels=image.data;
  const north=scan.site.latitude+scan.radius/R/rad,south=scan.site.latitude-scan.radius/R/rad;
  const extent=scan.radius/(R*rad*Math.cos(Math.max(Math.abs(north),Math.abs(south))*rad));
  const west=scan.site.longitude-extent,east=scan.site.longitude+extent;
  const top=Math.asinh(Math.tan(north*rad)),bottom=Math.asinh(Math.tan(south*rad));
  let min=Infinity,max=-Infinity;
  for(const row of scan.heights)for(const h of row)if(Number.isFinite(h)){min=Math.min(min,h);max=Math.max(max,h);}
  for(let y=0;y<size;y++){
    const lat=Math.atan(Math.sinh(top+(bottom-top)*(y+.5)/size))/rad;
    for(let x=0;x<size;x++){
      const {azimuth,distance}=bearing(scan.site,lat,west+(east-west)*(x+.5)/size);
      if(distance<scan.distances[0]||distance>scan.radius)continue;
      const r=Math.min(scan.distances.length-1,Math.round(distance/scan.pitch-1.5));
      const h=scan.heights[Math.round(azimuth)%360][r];
      if(!Number.isFinite(h))continue;
      const i=(y*size+x)*4,k=(h-min)/Math.max(1,max-min);
      pixels[i]=32+223*k;pixels[i+1]=114+93*k;pixels[i+2]=132-31*k;pixels[i+3]=205;
    }
  }
  ctx.putImageData(image,0,0);
  return {url:canvas.toDataURL(),min,max,bounds:L.latLngBounds([south,west],[north,east])};
}
@Component({
  selector:'app-horizon-map-layer',
  template:`
    @if(image();as img){
      <small>{{l('Elevation')}} · {{ui.number(img.min,0,' m')}} <i></i> {{ui.number(img.max,0,' m')}} · DEM</small>
    }
    <small>● {{l('Obstacles')}} · ┄ {{l('Azimuth')}} · {{ui.angle(db.azimuth(),2)}}</small>`,
  styles:['small{display:block}i{display:inline-block;width:6rem;height:.6rem;background:linear-gradient(90deg,#207284,#ffcf65)}:host:dir(rtl) i{transform:scaleX(-1)}']
})
export class HorizonMapLayerComponent{
  readonly map=input<L.Map|null>(null);
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
  private readonly scan=computed(()=>this.db.profile().scan);
  readonly image=computed(()=>{const s=this.scan();return s&&this.db.terrainVisible()?relief(s):null;});
  constructor(){
    effect(clear=>{
      const map=this.map(),image=this.image();if(!map||!image)return;
      const raster=L.imageOverlay(image.url,image.bounds,{interactive:false,opacity:.86,zIndex:3}).addTo(map);
      clear(()=>{raster.remove();});
    });
    effect(clear=>{
      const map=this.map(),p=this.db.profile();if(!map||!p.enabled)return;
      const group=L.layerGroup().addTo(map);
      for(const o of p.objects){
        const label=document.createElement('span');
        label.textContent=(o.name||this.l('Obstacles'))+' · '+this.ui.angle(o.angle,2)+' · '+(o.source||this.l('Manual'));
        L.circleMarker(destination(p.site,o.azimuth,o.distance),{radius:6,color:'#983c14',fillOpacity:.96,
          fillColor:'#ff9c54',bubblingMouseEvents:false}).bindTooltip(label).on('click',()=>this.db.aim(o.azimuth)).addTo(group);
      }
      clear(()=>{group.remove();});
    });
    effect(clear=>{
      const map=this.map(),p=this.db.profile(),az=this.db.azimuth();
      if(!map)return;
      const from:L.LatLngTuple=[p.site.latitude,p.site.longitude];
      const to=destination(p.site,az,this.db.dem.range()*1000);
      to[1]+=360*Math.round((from[1]-to[1])/360);
      const line=L.polyline([from,to],{interactive:false,color:'#702858',weight:3,dashArray:'7 5'}).addTo(map);
      clear(()=>{line.remove();});
    });
  }
}

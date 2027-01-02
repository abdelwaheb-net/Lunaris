import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CrescentVisibilityService } from './crescent-visibility.service';
import type { Grid, Update } from './zones.worker';
import { models, Model, Rating, ratings, viewingMethod } from './visibility-models';
import { Country, polygons } from './atlas.service';

export { ratings };
export const palette=['#04624f','#39bba8','#f3d24c','#e98932','#c34c62','#682c7d','#8894a8'];
const recent=new Map<string,Grid>();

@Injectable()
export class VisibilityGridService {
  readonly h=inject(CrescentVisibilityService);
  readonly step=signal(6);
  readonly progress=signal(0);
  readonly failure=signal(false);
  private readonly current=signal<Grid|null>(null);
  readonly grid=computed(()=>{
    const g=this.current();
    return g?.date===this.h.date() && g.step===this.step()?g:null;
  });
  constructor(){
    effect(destroy=>{
      const date=this.h.date(),step=this.step(),key=date+'/'+step;
      this.failure.set(false);
      this.current.set(recent.get(key)??null);
      this.progress.set(recent.has(key)?100:0);
      if(recent.has(key))return;
      try{
        const worker=new Worker(new URL('./zones.worker',import.meta.url),{type:'module'});
        worker.onmessage=({data}:MessageEvent<Update>)=>{
          this.progress.set(data.progress);
          if(data.grid){
            recent.set(key,data.grid);
            if(recent.size>10)recent.delete(recent.keys().next().value!);
            this.current.set(data.grid);worker.terminate();
          }
        };
        worker.onerror=()=>{this.failure.set(true);worker.terminate();};
        worker.postMessage({date,step});
        destroy(()=>worker.terminate());
      }catch{this.failure.set(true);}
    });
  }
}

// Rasterize in Web Mercator once per selection. Leaflet handles subsequent pan and zoom.
export function raster(grid:Grid, model:Model, filter:Rating|null, mask:Country[]|null, second:Model|null=null){
  const canvas=document.createElement('canvas');
  const size=canvas.width=canvas.height=2048;
  const ctx=canvas.getContext('2d')!;
  const X=(lon:number)=>(lon+180)*size/360;
  const Y=(lat:number)=>size*(1-Math.asinh(Math.tan(Math.max(-85.051129,Math.min(85.051129,lat))*Math.PI/180))/Math.PI)/2;
  if(mask){
    ctx.beginPath();
    for(const country of mask)for(const poly of polygons(country))for(const ring of poly){
      if(!ring.length)continue;
      const [firstLon,firstLat]=ring[0];
      ctx.moveTo(X(firstLon),Y(firstLat));
      for(let i=1;i<ring.length;i++){
        const [lon,lat]=ring[i];
        ctx.lineTo(X(lon),Y(lat));
      }
      ctx.closePath();
    }
    ctx.clip('evenodd');
  }
  const m=models.indexOf(model),other=second?models.indexOf(second):-1,n=360/grid.step;
  const binary=model==='Istanbul'||second==='Istanbul';
  for(let y=0;y<168/grid.step;y++){
    const top=Math.round(Y(84-y*grid.step)),bottom=Math.round(Y(84-(y+1)*grid.step));
    for(let x=0;x<n;x++){
      const index=grid.values[(y*n+x)*models.length+m];
      if(filter&&ratings[index]!==filter)continue;
      if(other!==-1){
        const a=viewingMethod(ratings[index]),b=viewingMethod(ratings[grid.values[(y*n+x)*models.length+other]]);
        // The Istanbul rule does not distinguish optical classes.
        if(a===null||b===null||(binary?(a==='below')===(b==='below'):a===b))continue;
      }
      const left=Math.round(x*size/n);
      ctx.fillStyle=palette[index];
      ctx.fillRect(left,top,Math.round((x+1)*size/n)-left,bottom-top);
    }
  }
  return canvas.toDataURL();
}

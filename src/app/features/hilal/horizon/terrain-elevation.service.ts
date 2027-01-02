import { Injectable, signal } from '@angular/core';
import type { Location } from '../../../models/astronomy.models';
import { R, rad, locationKey, destination } from './geodesy';

interface Tile {values:Float32Array;received:number;modified:string|null}
export interface Scan {
  site:Location; radius:number; zoom:number; pitch:number; origin:number|null;
  date:number; modified:string[]; tiles:number; expected:number;
  distances:number[]; heights:Float32Array[];
}
const source='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
const lifetime=24*3600*1000;
function pixel(lat:number,lon:number,n:number){
  return [Math.floor((lon+180)/360*n),Math.floor((1-Math.asinh(Math.tan(lat*rad))/Math.PI)*n/2)];
}
const tileId=(z:number,x:number,y:number)=>z+'/'+((x%2**z)+2**z)%2**z+'/'+y;
const cacheId=(p:Location,r:number)=>locationKey(p)+'/'+r;
type State={phase:'loading'|'unavailable'|'unsupported';done:number;total:number};
export const radiiKm=[4,12,32];
@Injectable({providedIn:'root'})
export class TerrainElevationService{
  private readonly tiles=new Map<string,Tile>();
  private readonly scans=signal(new Map<string,Scan>());
  private readonly statuses=signal(new Map<string,State>());
  private pending?:AbortController;
  readonly active=signal('');
  readonly range=signal(12);
  id(p:Location){return cacheId(p,this.range()*1000);}
  scan(p:Location){return this.scans().get(this.id(p))??null;}
  state(p:Location){return this.statuses().get(this.id(p));}
  cancel(){this.pending?.abort();}
  private async tile(id:string,stop:AbortSignal,refresh:boolean):Promise<Tile>{
    const cached=this.tiles.get(id);
    if(!refresh&&cached&&Date.now()-cached.received<lifetime)return cached;
    const res=await fetch(source+id+'.png',{signal:AbortSignal.any([stop,AbortSignal.timeout(14000)]),
      credentials:'omit',referrerPolicy:'no-referrer',cache:refresh?'reload':'default'});
    if(!res.ok)throw new Error();
    const blob=await res.blob();
    if(blob.size>2_000_000)throw new Error();
    const image=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
    try{
      stop.throwIfAborted();
      if(image.width!==256||image.height!==256)throw new Error();
      const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error();
      ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,256,256).data,values=new Float32Array(65536);
      for(let i=0;i<values.length;i++){
        const k=i*4,meters=pixels[k]*256+pixels[k+1]+pixels[k+2]/256-32768;
        // Terrarium may contain bathymetry. Do not use it as the sea surface.
        values[i]=pixels[k+3]===255&&meters>=0&&meters<=9000?meters:NaN;
      }
      const tile={values,received:Date.now(),modified:res.headers.get('last-modified')};
      this.tiles.set(id,tile);
      if(this.tiles.size>64)this.tiles.delete(this.tiles.keys().next().value!);
      return tile;
    }finally{image.close();}
  }
  async load(site:Location,refresh=false){
    const radius=this.range()*1000,key=cacheId(site,radius);
    if(this.active())return;
    const set=(state?:State)=>this.statuses.update(map=>{
      const next=new Map(map);
      if(state)next.set(key,state);else next.delete(key);
      return next;
    });
    const limit=Math.abs(site.latitude)+radius/R/rad;
    if(limit>=85){set({phase:'unsupported',done:0,total:0});return;}
    const z=Math.min(13,Math.floor(Math.log2(2*Math.PI*R*Math.cos(limit*rad)/radius)));
    const n=256*2**z,pitch=2*Math.PI*R*Math.cos(site.latitude*rad)/n;
    const [px,py]=pixel(site.latitude,site.longitude,n);
    const radiusPx=Math.ceil(radius*n/(2*Math.PI*R*Math.cos(limit*rad)));
    const ids:string[]=[];
    for(let y=Math.floor((py-radiusPx)/256);y<=Math.floor((py+radiusPx)/256);y++)
      for(let x=Math.floor((px-radiusPx)/256);x<=Math.floor((px+radiusPx)/256);x++)ids.push(tileId(z,x,y));
    const tiles=new Map<string,Tile>();
    const ctrl=this.pending=new AbortController(),stop=ctrl.signal;
    this.active.set(key);
    let cursor=0,done=0;
    const progress=()=>set({phase:'loading',done,total:ids.length});
    const receive=async()=>{
      while(cursor<ids.length&&!stop.aborted){
        const id=ids[cursor++];
        try{tiles.set(id,await this.tile(id,stop,refresh));}catch{stop.throwIfAborted();}
        done++;progress();
      }
    };
    try{
      progress();
      await Promise.all([receive(),receive(),receive()]);stop.throwIfAborted();
      if(!tiles.size)throw new Error();
      const read=(lat:number,lon:number)=>{
        const [x,y]=pixel(lat,lon,n);
        return tiles.get(tileId(z,Math.floor(x/256),Math.floor(y/256)))?.values[(y%256)*256+x%256]??NaN;
      };
      const center=read(site.latitude,site.longitude);
      const distances:number[]=[];
      for(let d=pitch*1.5;d<radius;d+=pitch)distances.push(d);
      distances.push(radius);
      const heights:Float32Array[]=[];
      let count=0;
      for(let az=0;az<360;az++){
        if(az%30===0){await new Promise<void>(resolve=>setTimeout(resolve,0));stop.throwIfAborted();}
        const row=Float32Array.from(distances,d=>read(...destination(site,az,d)));
        for(const h of row)if(Number.isFinite(h))count++;
        heights.push(row);
      }
      if(!count)throw new Error();
      const dates=[...tiles.values()];
      const scan:Scan={site,radius,zoom:z,pitch,origin:Number.isFinite(center)?center:null,
        date:Math.min(...dates.map(t=>t.received)),modified:[...new Set(dates.flatMap(t=>t.modified?[t.modified]:[]))],
        tiles:tiles.size,expected:ids.length,distances,heights};
      this.scans.update(map=>{
        const next=new Map(map);next.delete(key);next.set(key,scan);
        if(next.size>24)next.delete(next.keys().next().value!);
        return next;
      });
      set();
    }catch{set(stop.aborted?undefined:{phase:'unavailable',done,total:ids.length});}
    finally{this.active.set('');this.pending=undefined;}
  }
}

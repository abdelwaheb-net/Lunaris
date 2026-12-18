import { Injectable } from '@angular/core';
import { Body, GeoMoon, HelioVector, JupiterMoons, KM_PER_AU, PlanetOrbitalPeriod, Rotation_EQJ_ECL } from 'astronomy-engine';
import { planets } from '../../core/planetary-calculations.service';
import { dayMs } from '../../core/config';

export interface Vec { x:number; y:number; z:number }
export interface Camera { yaw:number; pitch:number; zoom:number; x:number; y:number; eye?:Vec }
export interface World extends Vec {
  name:string; parent:string; color:string; radius:number; distance:number;
}
const earth = { id: Body.Earth, name:'Terre', color:'#559bff' };
export const worlds = [...planets.slice(0,2),earth,...planets.slice(2)];
const satellites = ['Io','Europe','Ganymède','Callisto'];
const size: Record<string,number> = { Earth:8, Mercury:4, Venus:7, Mars:6, Jupiter:16, Saturn:12, Uranus:10, Neptune:10 };

@Injectable()
export class PlanetariumService {
  private readonly rotation = Rotation_EQJ_ECL().rot;
  private readonly orbitCache = new Map<Body,Vec[]>();
  private epoch = 0;
  private linearCache=false;
  // EQJ vectors in AU. Apply a common rotation, then compress only radial distance.
  private space(p: Vec, satellite = false, linear = false) {
    const r = this.rotation;
    const d = Math.hypot(p.x,p.y,p.z);
    const scale = linear ? 11 : satellite ? 6200 : 105*Math.log1p(d)/d;
    const axis = (i:number) => (r[0][i]*p.x + r[1][i]*p.y + r[2][i]*p.z)*scale;
    return { x:axis(0),y:axis(1),z:axis(2),distance:d*KM_PER_AU };
  }

  orbits(time: number, linear=false) {
    if (Math.abs(time-this.epoch) > dayMs * 365 || !this.orbitCache.size || linear!==this.linearCache) {
      this.linearCache=linear;
      this.epoch = time;
      for (const p of worlds) {
        const period = PlanetOrbitalPeriod(p.id)*dayMs;
        this.orbitCache.set(p.id,Array.from({length:161},(_,i)=>
          this.space(HelioVector(p.id,new Date(time+(i/160-.5)*period)),false,linear)));
      }
    }
    return [...this.orbitCache.values()];
  }

  positions(time: number, linear=false): World[] {
    const date = new Date(time);
    const bodies: World[] = [{x:0,y:0,z:0,distance:0,name:'Soleil',parent:'',color:'#ffaf42',radius:22}];
    for (const p of worlds) {
      const pos = this.space(HelioVector(p.id,date),false,linear);
      bodies.push({ ...pos,name:p.name,parent:'Soleil',color:p.color,radius:size[p.id] });
      const add = (name:string, offset:Vec) => {
        const delta = this.space(offset,true,linear);
        bodies.push({name, parent:p.name, radius:3, color:'#c9d7e9', distance:delta.distance,
          x:pos.x+delta.x, y:pos.y+delta.y, z:pos.z+delta.z});
      };
      if (p.id === Body.Earth) add('Lune',GeoMoon(date));
      if (p.id === Body.Jupiter) {
        const moons = JupiterMoons(date);
        [moons.io,moons.europa,moons.ganymede,moons.callisto].forEach((m,i)=>add(satellites[i],m));
      }
    }
    return bodies;
  }

  // Translate along camera axes, keeping the eye in world coordinates when looking around.
  fly(view:Camera, origin:Vec, right:number, up:number, forward:number):Camera {
    const a=view.yaw,b=view.pitch;
    const eye=view.eye ?? origin;
    const x=right-(view.eye ? 0 : view.x/view.zoom);
    const y=up+(view.eye ? 0 : view.y/view.zoom);
    const z=(view.eye ? 0 : 1250)-forward;
    const horizontal=z*Math.cos(b)-y*Math.sin(b);
    return {...view,x:0,y:0,eye:{
      x:eye.x+x*Math.cos(a)+horizontal*Math.sin(a),
      y:eye.y-x*Math.sin(a)+horizontal*Math.cos(a),
      z:eye.z+y*Math.cos(b)+z*Math.sin(b)
    }};
  }

  scene(time:number, view:Camera, target:string) {
    const bodies = this.positions(time);
    const origin = view.eye ?? bodies.find(b=>b.name===target) ?? bodies[0];
    const a = view.yaw, b = view.pitch;
    const project = (p:Vec) => {
      const dx=p.x-origin.x, dy=p.y-origin.y, dz=p.z-origin.z;
      const x = dx*Math.cos(a)-dy*Math.sin(a);
      const y = dx*Math.sin(a)+dy*Math.cos(a);
      const depth = y*Math.cos(b)+dz*Math.sin(b);
      const distance = (view.eye ? 0 : 1250)-depth;
      if (distance < 8) return null;
      const scale = view.zoom * 1250/distance;
      return { x:view.x+x*scale, y:view.y+(y*Math.sin(b)-dz*Math.cos(b))*scale,depth,scale };
    };
    const sun = project(bodies[0]);
    const dots = bodies.flatMap(body=>{
      const point = project(body);
      if (!point) return [];
      const angle = sun ? Math.atan2(sun.y-point.y,sun.x-point.x) : 0;
      return { ...body,...point,r:body.radius*Math.sqrt(point.scale),
        lightX:body.parent ? .5+.36*Math.cos(angle) : .4, lightY:body.parent ? .5+.36*Math.sin(angle) : .4 };
    }).sort((u,v)=>u.depth-v.depth);
    const lines = this.orbits(time).map(orbit => {
      let path='',start=true;
      for(const p of orbit) {
        const q=project(p);
        if(!q){start=true;continue;}
        path+=(start?'M':'L')+q.x.toFixed(2)+','+q.y.toFixed(2);
        start=false;
      }
      return path;
    });
    return { dots,lines,origin,bodies };
  }
}

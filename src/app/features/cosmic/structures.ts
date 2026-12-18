import { constants as C, pc, Params, Point, Result } from './registry';

export function lattice(p:Params,d:number){
  const box=p['box'],k=2*Math.PI*p['waves']/box,A=p['amplitude']*d;
  const points:Point[]=[];
  let peak=0;
  for(let i=0;i<1000;i++){
    const q=[i%10,Math.floor(i/10)%10,Math.floor(i/100)].map(n=>box*((n+.5)/10-.5));
    let jac=1;
    const [x,y,z]=q.map((v,j)=>{
      const a=A*(1-.12*j);
      jac*=1-a*Math.cos(v*k);
      return v-a*Math.sin(v*k)/k;
    });
    peak=Math.max(peak,1/jac);
    points.push({x,y,z,group:jac<.35?2:jac<.8?1:0});
  }
  return {points,peak};
}

type Particle=Point&{vx:number;vy:number;vz:number};
const soft=3;
const gm=C.gmSun*1e11*(C.year*1e6)**2/(pc*1000)**3;
export function encounter(p:Params,progress:(n:number)=>void):Result{
  const ratio=p['ratio'],gap=p['gap'],mass=gm*p['mass'],mus=[mass,mass*ratio];
  const speed=p['speed']*Math.sqrt((mus[0]+mus[1])*gap**2/(gap**2+soft**2)**1.5);
  const bodies:Particle[]=[-ratio,1].map(f=>({x:gap*f/(1+ratio),y:0,z:0,vx:0,vy:speed*f/(1+ratio),vz:0,group:2}));
  // Deterministic tracers are initial conditions, never loaded observational data.
  for(let g=0;g<2;g++){
    const center=bodies[g];
    for(let i=0;i<180;i++){
      const u=(i+.5)/180,angle=i*2.399963229728653,r=(1+9*u)*Math.cbrt(mus[g]/mass);
      const a=p['shape']===0?6*u+Math.PI*(i%2)+.19*Math.sin(i*47):angle;
      const v=Math.sqrt(mus[g]*r*r/(r*r+soft*soft)**1.5);
      const tilt=p['shape']===1?angle*1.517:p['shape']===2?Math.sin(i*47):g*.55;
      const dx=r*Math.cos(a),dy=r*Math.sin(a),w=p['shape']===2?1+.4*Math.sin(33*i):1;
      bodies.push({x:center.x+dx*w,y:dy*Math.cos(tilt),z:dy*Math.sin(tilt),
        vx:-v*Math.sin(a),vy:center.vy+v*Math.cos(a)*Math.cos(tilt),vz:v*Math.cos(a)*Math.sin(tilt),group:g});
    }
  }
  function kick(h:number){
    for(const b of bodies)for(let j=0;j<2;j++){
      const c=bodies[j],x=c.x-b.x,y=c.y-b.y,z=c.z-b.z;
      const scale=h*mus[j]/(x*x+y*y+z*z+soft*soft)**1.5;
      b.vx+=scale*x;b.vy+=scale*y;b.vz+=scale*z;
    }
  }
  function energy(){
    const [a,b]=bodies;
    return .5*((a.vx-b.vx)**2+(a.vy-b.vy)**2)-(mus[0]+mus[1])/Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2+soft**2);
  }
  const initial=energy(),times:number[]=[],distances:number[]=[],rates:number[]=[],frames:Point[][]=[];
  let drift=0;
  for(let step=0;step<=800;step++){
    if(step){
      kick(.25);
      for(const b of bodies){b.x+=b.vx*.5;b.y+=b.vy*.5;b.z+=b.vz*.5;}
      kick(.25);
    }
    drift=Math.max(drift,Math.abs(energy()-initial)/((mus[0]+mus[1])/gap));
    if(step%10===0){
      const [a,b]=bodies,t=step/2;
      times.push(t);distances.push(Math.hypot(a.x-b.x,a.y-b.y));
      rates.push(1000*p['gas']/p['tau']*Math.exp(-t/p['tau']));
      frames.push(bodies.map(({x,y,z,group})=>({x,y,z,group})));
      progress(step/8);
    }
  }
  return {x:{values:times,unit:'Myr',label:'Temps'},frames,spaceUnit:'kpc',
    curves:[{values:distances,label:'Séparation',unit:'kpc'},{values:rates,label:'Formation stellaire supposée',unit:'M☉/an'}],
    metrics:[{label:'Séparation minimale échantillonnée',unit:'kpc',value:Math.min(...distances)},
      {label:'Dérive énergétique maximale / (GM/d₀)',unit:'1',value:drift}],
    notes:['Énergie relative des noyaux uniquement. Tracés toutes les 5 Myr. La morphologie initiale n’est pas un équilibre auto-gravitant.']};
}

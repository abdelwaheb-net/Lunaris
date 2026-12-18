import type { Run } from './lab';
import { Point } from './registry';
import { lattice } from './structures';

export const visual=['web','encounter','expansion','hole','binary','world','shell','orbit','lens'];
export const palette=['#6ac8ff','#b592ff','#ffd489','#ff7e85','#3567b5','#78eed5'];
export interface Frame{points:Point[];scale:number;unit:string;legend:string}
export function frame(run:Run,i:number):Frame{
  const r=run.result!,p=run.spec.params,axis=r.x.values,t=axis[i],v=r.curves[0].values;
  const points:Point[]=[];
  const insert=(x:number,y:number,z:number,group:number)=>points.push({x,y,z,group});
  function ring(radius:number,z:number,color:number,count=90){
    for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count;
      insert(radius*Math.cos(a),radius*Math.sin(a),z,color);
    }
  }
  switch(run.spec.model){
    case 'encounter':return {points:r.frames![i],scale:p['gap']*.9,unit:'kpc',legend:'Deux populations de traceurs en bleu et violet. Noyaux en or. Les particules éjectées peuvent sortir du cadre.'};
    case 'web':return {points:lattice(p,t).points,unit:'Mpc',scale:p['box']*.58,legend:'Densité croissante du bleu au violet puis à l’or. Aucune galaxie observée.'};
    case 'expansion':{
      const d=r.curves[2].values[i];
      for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++)for(let l=-3;l<=3;l++)insert(j*d,k*d,l*d,j||k||l?0:2);
      return {points,unit:'Mpc',scale:p['distance']*p['end']*3.5,legend:'Réseau de repères comobiles à séparation physique variable. Origine arbitraire en or.'};
    }
    case 'world':{
      const max=Math.max(...v);
      for(let lat=-90;lat<=90;lat+=4){
        const angle=lat*Math.PI/180,flux=v[lat+90]/max;
        ring(Math.cos(angle),Math.sin(angle),Math.abs(lat+90-i)<=2?2:flux<.2?4:flux<.5?0:flux<.8?5:3,Math.max(1,Math.round(90*Math.cos(angle))));
      }
      return {points,unit:'R planète',scale:1.1,legend:'Insolation moyenne du bleu au rouge, parallèle choisi en or. Sphère unité en coordonnées planétaires.'};
    }
    case 'hole':{
      const rs=r.metrics[0].value;
      for(let j=0;j<axis.length;j+=5)ring(axis[j]/rs,r.curves[2].values[j]/rs-2,0);
      ring(t/rs,r.curves[2].values[i]/rs-2,2);
      return {points,unit:'rₛ',scale:p['outer']*1.2,legend:'Plongement spatial de Flamm, hauteur translatée de −2 rₛ. Cercle choisi en or.'};
    }
    case 'orbit':{
      for(let j=0;j<axis.length;j++)insert(r.curves[2].values[j],r.curves[3].values[j],0,0);
      insert(0,0,0,2);insert(r.curves[2].values[i],r.curves[3].values[i],0,3);
      return {points,unit:'km',scale:p['far']*1.08,legend:'Foyer terrestre en or et position calculée en rose. Symboles agrandis.'};
    }
    case 'binary':{
      const d=r.curves[1].values[i],f=p['secondary']/(p['primary']+p['secondary']);
      insert(-d*f,0,0,2);insert(d*(1-f),0,0,3);
      const length=r.curves[1].values[0];
      for(let k=1;k<=15;k++){
        const a=k*length/15;
        ring(a,length*.04*Math.cos(k*1.2-i*.25),0);
      }
      return {points,unit:'km',scale:length,legend:'Séparation barycentrique calculée à orientation fixe. Ondulations schématiques hors échelle, sans amplitude physique.'};
    }
    case 'lens':{
      const x=t/p['duration'],y=p['impact'],u=Math.hypot(x,y);
      ring(1,0,0);insert(0,0,0,1);insert(x,y,0,3);
      for(const sign of [-1,1]){
        const k=(1+sign*Math.sqrt(1+4/u**2))/2;
        insert(x*k,y*k,0,2);
      }
      return {points,unit:'θE',scale:Math.max(3.6,p['impact']+1.7),legend:'Plan angulaire. Cercle d’Einstein bleu, source rose, deux images en or.'};
    }
    case 'shell':{
      for(let j=-16;j<=16;j++)ring(v[i]*Math.cos(j*Math.PI/32),v[i]*Math.sin(j*Math.PI/32),j%2?0:1,60);
      return {points,unit:'pc',scale:v[v.length-1],legend:'Coquille sphérique idéale. La couleur distingue les parallèles.'};
    }
    default:throw new Error('Scène indisponible');
  }
}

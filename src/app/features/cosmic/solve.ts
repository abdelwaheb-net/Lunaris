import { constants as C, pc, Recipe, recipe, Result } from './registry';
import { encounter, lattice } from './structures';
import { simulate } from '../simulation/models';

const pi=Math.PI,deg=pi/180;
export function solve(input:Recipe,progress:(n:number)=>void):Result{
  const spec=recipe(input),p=spec.params;
  const out:Result={x:{values:[],label:'',unit:''},curves:[],metrics:[],notes:[]};
  const metric=(label:string,value:number,unit:string)=>out.metrics.push({label,value,unit});
  function sample(label:string,unit:string,n:number,titles:string[],fn:(u:number)=>number[]){
    out.x={label,unit,values:[]};
    out.curves=titles.map(t=>{const [name,symbol]=t.split('|');return {label:name,unit:symbol,values:[]};});
    for(let i=0;i<=n;i++){
      const [x,...values]=fn(i/n);
      out.x.values.push(x);
      values.forEach((value,j)=>out.curves[j].values.push(value));
      if(i%10===0)progress(Math.floor(spec.model==='orbit'?50+50*i/n:100*i/n));
    }
  }
  switch(spec.model){
    case 'web':{
      sample('Croissance D','1',60,['Pic échantillonné ρ/ρ̄|1','Pic théorique ρ/ρ̄|1'],u=>{
        const a=p['amplitude']*u;
        return [u,lattice(p,u).peak,1/((1-a)*(1-.88*a)*(1-.76*a))];
      });
      metric('Pas initial de grille',p['box']/10,'Mpc');
      out.notes.push('La grille de 10³ points sous-échantillonne les pics. Les traceurs représentent des éléments de matière.');
      break;
    }
    case 'expansion':{
      const m=p['omega'],l=1-m,h=p['h'],factor=2*pc*1000/(3*h*Math.sqrt(l)*C.year*1e9);
      const age=(a:number)=>factor*Math.asinh(Math.sqrt(l/m)*a**1.5);
      metric('Âge à a = 1',age(1),'Gyr');metric('Énergie sombre ΩΛ',l,'1');
      sample('Âge cosmique','Gyr',200,['Facteur a|1','Taux de Hubble|km/s/Mpc','Séparation physique|Mpc'],u=>{
        const a=u<=.5?.01+1.98*u:1+2*(u-.5)*(p['end']-1);
        return [age(a),a,h*Math.sqrt(m/a**3+l),a*p['distance']];
      });break;
    }
    case 'encounter':return encounter(p,progress);
    case 'decay':{
      const radius=p['radius']*1000*pc,v=p['speed']*1000,gm=C.gmSun*p['sat']*1e9;
      const time=1.17*radius**2*v/(gm*p['log'])/(C.year*1e9);
      const minimum=Math.max(.1,10*gm/(radius*v*v));
      metric('Durée formelle extrapolée',time,'Gyr');
      metric('Rayon d’arrêt',minimum*p['radius'],'kpc');
      sample('Temps','Gyr',240,['Distance au centre|kpc','Fraction de masse intérieure|1'],u=>{
        const f=u*(1-minimum**2),r=radius*Math.sqrt(1-f);
        return [time*f,r/(pc*1000),gm/(r*v**2)];
      });
      out.notes.push('Projection illustrative à halo constant. La durée formelle peut excéder l’âge cosmique.');
      break;
    }
    case 'halo':{
      sample('Rayon','kpc',240,['Vitesse totale|km/s','Baryons seuls|km/s','Halo seul|km/s'],u=>{
        const r=.5+59.5*u,b=C.gmSun*1e10*p['mass']/(r*1000*pc)/1e6,x=r/p['core'];
        const halo=p['speed']**2*(1-Math.atan(x)/x);
        return [r,Math.sqrt(b+halo),Math.sqrt(b),Math.sqrt(halo)];
      });break;
    }
    case 'hole':{
      const rs=2*C.gmSun*p['mass']/C.c**2/1000;
      metric('Rayon de Schwarzschild',rs,'km');metric('Orbite circulaire stable limite',3*rs,'km');
      sample('Rayon','km',240,['Temps propre / temps distant|1','Décalage z|1','Hauteur du plongement|km'],u=>{
        const r=1.05+(p['outer']-1.05)*u*u,t=Math.sqrt(1-1/r);
        return [r*rs,t,1/t-1,2*rs*Math.sqrt(r-1)];
      });break;
    }
    case 'lens':{
      sample('Temps relatif au pic','j',400,['Amplification|1'],u=>{
        const t=6*u-3,b=Math.hypot(t,p['impact']);return [t*p['duration'],(b*b+2)/(b*Math.sqrt(b*b+4))];
      });break;
    }
    case 'binary':{
      const a=p['primary'],b=p['secondary'],mc=(a*b)**.6/(a+b)**.2;
      const max=.027*C.c**3/(pi*C.gmSun*(a+b)),f0=p['start'];
      const coeff=5/256*(C.gmSun*mc/C.c**3)**(-5/3)*pi**(-8/3);
      metric('Masse de chirp',mc,'M☉');metric('Fréquence limite',max,'Hz');
      sample('Temps écoulé','s',400,['Fréquence gravitationnelle|Hz','Séparation|km'],u=>{
        const f=f0*(max/f0)**u;
        return [coeff*(f0**(-8/3)-f**(-8/3)),f,Math.cbrt(C.gmSun*(a+b)/(pi*f)**2)/1000];
      });break;
    }
    case 'pulsar':{
      const period=p['period']/1000,k=period*p['rate']*1e-15;
      sample('Temps','an',240,['Période|ms','Puissance de freinage|W'],u=>{
        const t=1e5*u**3,P=Math.sqrt(period**2+2*k*t*C.year);return [t,P*1000,4*pi*pi*p['inertia']*1e38*k/P**4];
      });break;
    }
    case 'shell':{
      sample('Âge','an',200,['Rayon|pc','Diamètre apparent|arcsec'],u=>{
        const t=100*u,r=t*C.year*p['speed']*1000/pc;return [t,r,2*Math.atan(r/(1000*p['distance']))/deg*3600];
      });break;
    }
    case 'jet':{
      const b=p['beta'];
      sample('Angle','°',180,['Vitesse apparente|c','Facteur Doppler|1'],u=>{
        const t=u*pi/2,d=1-b*Math.cos(t);return [90*u,b*Math.sin(t)/d,Math.sqrt(1-b*b)/d];
      });break;
    }
    case 'world':{
      const r=p['radius']*C.earthRadius,g=C.gmEarth*p['mass']/r**2,e=p['ecc'],phase=p['phase']*deg;
      const distance=p['axis']*(1-e*e)/(1+e*Math.cos(phase)),S=C.sunLum*p['light']/(4*pi*(C.au*distance)**2);
      const dec=Math.asin(Math.sin(p['tilt']*deg)*Math.sin(phase)),eq=(S*(1-p['albedo'])/(4*C.sigma))**.25;
      const T=eq+p['warming'],mu=[.028014,.04401,.002016][p['gas']],scale=C.gas*T/(mu*g);
      const spin=(2*pi/(p['rotation']*3600))**2*r/g;
      metric('Gravité',g,'m/s²');metric('Distance instantanée',distance,'ua');metric('Équilibre uniforme',eq,'K');
      metric('Température supposée',T,'K');metric('Hauteur d’échelle',scale/1000,'km');
      metric('Densité de surface idéale',p['pressure']*1e5*mu/(C.gas*T),'kg/m³');metric('Accélération centrifuge / g',spin,'1');
      if(p['mminus']||p['mplus']||p['rminus']||p['rplus']){
        const gravity=(mass:number,radius:number)=>C.gmEarth*mass/(C.earthRadius*radius)**2;
        metric('Gravité minimale',gravity(p['mass']-p['mminus'],p['radius']+p['rplus']),'m/s²');
        metric('Gravité maximale',gravity(p['mass']+p['mplus'],p['radius']-p['rminus']),'m/s²');
        out.notes.push('Plage de gravité obtenue aux extrêmes opposés de masse et de rayon. Corrélations ignorées, sans niveau de confiance statistique.');
      }else out.notes.push('Aucun écart de masse ou de rayon fourni. Incertitude de gravité inconnue.');
      if(spin>=.1)out.notes.push('Rotation rapide, hypothèse sphérique fragile ou incompatible avec la gravité.');
      if(scale/r>.05)out.notes.push('Hauteur d’échelle élevée, approximation de gravité constante fragile.');
      if(p['pressure']>10||T<100)out.notes.push('Gaz idéal potentiellement inadapté à cette pression ou température.');
      sample('Latitude','°',180,['Insolation moyenne|W/m²','Puissance absorbée|W/m²','Énergie par rotation|MJ/m²'],u=>{
        const lat=pi*(u-.5),H=Math.acos(Math.min(1,Math.max(-1,-Math.tan(lat)*Math.tan(dec))));
        const F=Math.max(0,S/pi*(H*Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.sin(H)));
        return [180*u-90,F,F*(1-p['albedo']),F*p['rotation']*.0036];
      });break;
    }
    case 'particle':{
      sample('Vitesse','c',300,['Cinétique relativiste|MeV','Cinétique classique|MeV','Facteur γ|1'],u=>{
        const b=u*p['end'],gamma=1/Math.sqrt(1-b*b);
        return [b,(gamma-1)*p['energy'],.5*p['energy']*b*b,gamma];
      });break;
    }
    case 'star':{
      sample('Température','K',200,['Luminosité|L☉','Flux à 1 ua|W/m²'],u=>{
        const t=2000+u*(p['temperature']-2000),L=4*pi*(C.sunRadius*p['radius'])**2*C.sigma*t**4;
        return [t,L/C.sunLum,L/(4*pi*C.au**2)];
      });break;
    }
    case 'orbit':{
      const result=simulate({model:'Terre',name:spec.name.slice(0,80),near:p['near'],far:p['far'],steps:500,mass:1},n=>progress(n/2));
      metric('Période',result.seconds/3600,'h');
      sample('Temps','s',500,['Rayon|km','Vitesse|km/s','X|km','Y|km'],u=>{
        const r=result.rows[Math.round(u*500)];return [r.seconds,r.radiusKm,r.speedKmS,r.xKm,r.yKm];
      });break;
    }
    default:throw new Error('Modèle absent.');
  }
  if([out.x,...out.curves].some(s=>!s.values.every(Number.isFinite))||out.x.values.some((x,i,v)=>i>0&&x<=v[i-1]))throw new Error('Résolution numérique insuffisante.');
  return out;
}

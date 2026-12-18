import type { Result } from './registry';

const units:[string,number][][]=[
  [['ms',.001],['s',1],['min',60],['h',3600],['j',86400],['an',31557600],['Myr',31557600e6],['Gyr',31557600e9]],
  [['m',1],['km',1000],['ua',149597870700],['pc',3.085677581491367e16],['kpc',3.085677581491367e19],['Mpc',3.085677581491367e22]],
  [['m/s',1],['km/s',1000],['c',299792458]],[['Hz',1],['kHz',1000]],
  [['°',1],['arcsec',1/3600],['rad',180/Math.PI]],[['eV',1],['keV',1e3],['MeV',1e6],['GeV',1e9]],
  [['W/m²',1],['kW/m²',1000]],[['W',1],['L☉',3.828e26]],[['1',1],['%',.01]]
];
function group(unit:string):[string,number][]{return units.find(g=>g.some(([s])=>s===unit))??[[unit,1]];}
export const choices=(unit:string)=>group(unit).map(([s])=>s);
function conversion(from:string,to:string){
  const g=group(to),a=g.find(v=>v[0]===from),b=g.find(v=>v[0]===to);
  if(!a||!b)throw new Error('Unités incompatibles.');
  return a[1]/b[1];
}
function parse(value:string){
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())||!Number.isFinite(+value)||Math.abs(+value)>1e60)
    throw new Error('Nombre invalide ou hors limite.');
  return +value;
}
function lowerBound(v:number[],x:number){
  let a=0,b=v.length;
  while(a<b){const mid=(a+b)>>>1;if(v[mid]<x)a=mid+1;else b=mid;}
  return a;
}
export function compare(result:Result,curve:number,raw:string,xUnit:string,yUnit:string,offset:number){
  const x=result.x.values,y=result.curves[curve];
  if(!Number.isFinite(offset)||Math.abs(offset)>1e40)throw new Error('Décalage invalide.');
  const k=conversion(xUnit,result.x.unit),scale=conversion(yUnit,y.unit);
  const lines=raw.trim().split(/\r?\n/),header=lines.shift()?.trim(),sigma=header==='x,y,sigma';
  if(!sigma&&header!=='x,y'||lines.length<2||lines.length>3000)throw new Error('En-tête x,y ou x,y,sigma et 2 à 3 000 lignes attendus.');
  const set=new Set<number>();
  const original=lines.map((line,i)=>{
    const cells=line.split(',').map(parse);
    if(cells.length!==(sigma?3:2))throw new Error('Colonnes incohérentes à la ligne '+(i+2));
    const t=cells[0]*k+offset,observed=cells[1]*scale,error=sigma?cells[2]*scale:0;
    if(set.has(t)||sigma&&error<=0)throw new Error('Abscisse répétée ou incertitude non positive à la ligne '+(i+2));
    set.add(t);return {line:i+2,t,observed,error};
  }).sort((a,b)=>a.t-b.t);
  const outside=original.filter(r=>r.t<x[0]||r.t>x[x.length-1]);
  const rows=original.filter(r=>r.t>=x[0]&&r.t<=x[x.length-1]).map(r=>{
    const i=Math.max(1,lowerBound(x,r.t)),w=(r.t-x[i-1])/(x[i]-x[i-1]);
    const expected=y.values[i-1]*(1-w)+y.values[i]*w;
    return {...r,expected,delta:r.observed-expected};
  });
  const n=rows.length;
  if(n<2)throw new Error('Au moins deux mesures doivent recouvrir la courbe. Vérifiez les unités et l’origine.');
  const bias=rows.reduce((a,r)=>a+r.delta,0)/n,mae=rows.reduce((a,r)=>a+Math.abs(r.delta),0)/n;
  const rmse=Math.sqrt(rows.reduce((a,r)=>a+r.delta*r.delta,0)/n);
  const chi2=sigma?rows.reduce((a,r)=>a+(r.delta/r.error)**2,0):null;
  if(!Number.isFinite(rmse)||chi2!==null&&!Number.isFinite(chi2))throw new Error('Dynamique numérique excessive.');
  const obs=rows.map(r=>r.observed).sort((a,b)=>a-b),sim=rows.map(r=>r.expected).sort((a,b)=>a-b);
  let distance=0,i=0,j=0;
  for(const v of [...obs,...sim].sort((a,b)=>a-b)){
    while(i<n&&obs[i]<=v)i++;while(j<n&&sim[j]<=v)j++;
    distance=Math.max(distance,Math.abs(i-j)/n);
  }
  return {curve,unit:y.unit,axis:result.x.unit,rows,outside,bias,rmse,mae,chi2,distance,
    transformations:{xUnit,yUnit,k,scale,offset,method:'Tri, conversion multiplicative puis décalage en unité cible, interpolation linéaire sans extrapolation'}};
}
export type Comparison=ReturnType<typeof compare>;

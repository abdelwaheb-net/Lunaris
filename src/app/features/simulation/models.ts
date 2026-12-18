export interface Scenario {name:string; model:'Terre'|'Planète'|'Binaire'|'Transfert';near:number;far:number;mass:number;steps:number}
export const modes=['Terre','Planète','Binaire','Transfert'] as const;
export const assumptions='Deux corps ponctuels isolés, pas de perturbation, de manœuvre ni de capture. Flux relatif à la distance minimale, luminosité constante.';
export const standard={earth:398600.435507,sun:132712440041.27942,au:149597870.7};
export function valid(s:Scenario){
  return !!s&&typeof s.name==='string'&&s.name.trim().length>0&&s.name.length<=80&&modes.includes(s.model)&&
    [s.near,s.far,s.mass].every(Number.isFinite)&&s.near>=(s.model==='Terre'?6379:0.001)&&s.far>=s.near&&s.far<=s.near*100&&
    s.far<=(s.model==='Terre'?1e7:1e4)&&s.mass>=.01&&s.mass<=200&&Number.isInteger(s.steps)&&s.steps>=100&&s.steps<=100000;
}
export function simulate(s:Scenario,progress:(percent:number)=>void){
  if(!valid(s))throw new Error();
  const earth=s.model==='Terre',unit=earth?1:standard.au,mu=earth?standard.earth:standard.sun*s.mass;
  const a=(s.near+s.far)*unit/2,e=(s.far-s.near)/(s.far+s.near);
  const span=s.model==='Transfert'?Math.PI:Math.PI*2,seconds=span*Math.sqrt(a**3/mu);
  const rows:{seconds:number;xKm:number;yKm:number;radiusKm:number;speedKmS:number;relativeFlux:number|null}[]=[];
  const stride=Math.ceil(s.steps/500);
  for(let i=0;i<=s.steps;i++){
    const mean=span*i/s.steps;
    let E=e<.8?mean:Math.PI;
    for(let j=0;j<30;j++){
      const d=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
      E-=d;if(Math.abs(d)<1e-13)break;
    }
    if(Math.abs(E-e*Math.sin(E)-mean)>1e-10)throw new Error();
    const radiusKm=a*(1-e*Math.cos(E)),speedKmS=Math.sqrt(mu*(2/radiusKm-1/a));
    if(i%stride===0||i===s.steps)rows.push({seconds:seconds*i/s.steps,xKm:a*(Math.cos(E)-e),yKm:a*Math.sqrt(1-e*e)*Math.sin(E),
      radiusKm,speedKmS,relativeFlux:s.model==='Planète'?(s.near*unit/radiusKm)**2:null});
    if(i%Math.ceil(s.steps/20)===0)progress(Math.floor(100*i/s.steps));
  }
  return {mu,a,e,seconds,rows};
}
export type Output=ReturnType<typeof simulate>;

import { solve } from '../cosmic/solve';
import { compare, Comparison } from '../cosmic/comparison';
import { Result, lookup, Recipe, problem } from '../cosmic/registry';
import { Experiment, Findings, Scenario, grid, output, validate, numericFields } from './protocol';

function interpolate(s:Pick<Scenario,'x'|'y'>,x:number){
  const a=s.x.values,y=s.y.values;
  let i=1;
  while(i<a.length-1&&a[i]<x)i++;
  return y[i-1]+(y[i]-y[i-1])*((x-a[i-1])/(a[i]-a[i-1]));
}
function median(values:number[]){
  const sorted=[...values].sort((a,b)=>a-b),i=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[i]:(sorted[i]+sorted[i-1])/2;
}
function scan(f:Findings,c:Comparison){
  const rows=c.rows,values=rows.map(r=>c.chi2===null?r.delta:r.delta/r.error);
  const middle=median(values),mad=median(values.map(v=>Math.abs(v-middle)));
  if(!mad||values.length<5){f.notes.push('Détection MAD indisponible · moins de cinq paires ou dispersion médiane nulle.');return;}
  f.anomalies=values.map((v,i)=>({line:rows[i].line,score:.6745*(v-middle)/mad}))
    .filter(r=>Number.isFinite(r.score)&&Math.abs(r.score)>3.5).sort((a,b)=>Math.abs(b.score)-Math.abs(a.score));
  f.notes.push('Écarts au-delà de 3,5 en valeur absolue du score médian modifié sur les résidus'+(c.chi2===null?' bruts.':' divisés par σ.')+' Signal exploratoire après sélection du modèle.');
}
function posterior(rows:Scenario[]):[number,number]{
  const minimum=Math.min(...rows.map(s=>s.fit!.chi2!));
  const weights=rows.map(s=>Math.exp(-.5*(s.fit!.chi2!-minimum)));
  const total=weights.reduce((a,b)=>a+b);
  rows.forEach((s,i)=>s.weight=weights[i]/total);
  const quantile=(level:number)=>{
    let sum=0;
    return (rows.find(r=>(sum+=r.weight!)>=level)??rows[rows.length-1]).parameter;
  };
  return [quantile(.025),quantile(.975)];
}
// Compare the same output at common abscissae after varying one input at a time.
function rankInputs(center:Recipe,index:number,reference:Scenario,progress:(n:number)=>void):Findings['ranking']{
  const fields=numericFields(lookup(center.model)!).filter(f=>!['mminus','mplus','rminus','rplus'].includes(f.key));
  return fields.map((f,i)=>{
    const value=center.params[f.key],base={key:f.key,value,unit:f.unit};
    const samples=[.95,1.05].map(k=>({...center,params:{...center.params,[f.key]:k*value}}));
    progress(Math.floor(65+33*i/fields.length));
    if(!value||samples.some(s=>problem(lookup(s.model)!,s.params)))return {...base,impact:null};
    try{
      const curves=samples.map(s=>{const r=solve(s,()=>{});return {x:r.x,y:r.curves[index]};});
      const common=[...curves,reference];
      const a=Math.max(...common.map(v=>v.x.values[0])),b=Math.min(...common.map(v=>v.x.values.at(-1)!));
      if(!(b>a))return {...base,impact:null};
      let impact=0;
      for(let j=0;j<=80;j++){
        const x=a+(b-a)*j/80;
        impact=Math.max(impact,Math.abs(interpolate(curves[0],x)-interpolate(curves[1],x)));
      }
      return {...base,impact};
    }catch{return {...base,impact:null};}
  }).sort((a,b)=>(b.impact??-1)-(a.impact??-1));
}
function calculate({protocol:p,data}:Experiment,progress:(n:number)=>void):Findings{
  const issue=validate(p);
  if(issue)throw new Error(issue);
  if(p.gaussian&&!data?.csv.trim().startsWith('x,y,sigma'))throw new Error('Le calcul bayésien requiert la colonne sigma et des mesures.');
  const channel=output(p),specs=grid(p),scenarios:Scenario[]=[],notes:string[]=[];
  const match=(r:Result,i:number)=>compare(r,i,data!.csv,data!.xUnit,data!.yUnit,data!.offset);
  let paired:Comparison|undefined,best:number|undefined,alternative:Findings['alternative'],loss=Infinity;
  for(const [i,s] of specs.entries()){
    let previous=0;
    const r=solve(s,n=>{if(n>previous){progress(Math.floor((p.rank?65:98)*(i+n/100)/specs.length));previous=n;}});
    const y=r.curves[p.curve];
    if(y.unit!==channel.yUnit||r.x.unit!==channel.unit)throw new Error('Unités de sortie incompatibles.');
    const scenario:Scenario={parameter:s.params[p.key],x:r.x,y,diagnostics:r.notes,metrics:r.metrics};
    scenarios.push(scenario);
    if(data){
      const c=match(r,p.curve);
      if(paired&&(paired.rows.length!==c.rows.length||paired.rows.some((v,k)=>v.line!==c.rows[k].line)))
        throw new Error('Les scénarios ne couvrent pas les mêmes mesures. Restreignez le CSV au domaine commun.');
      scenario.fit={rmse:c.rmse,chi2:c.chi2,bias:c.bias,mae:c.mae};
      const score=c.chi2??c.rmse;
      if(score<loss){
        paired=c;best=i;loss=score;
        if(p.curve===0&&channel.alternative!==undefined){
          const alt=match(r,channel.alternative);
          alternative={label:r.curves[channel.alternative].label,rmse:alt.rmse,chi2:alt.chi2};
        }
      }
    }
  }
  const left=Math.max(...scenarios.map(s=>s.x.values[0])),right=Math.min(...scenarios.map(s=>s.x.values.at(-1)!));
  if(!(left<right))throw new Error('Aucun domaine commun. Resserrez les bornes.');
  let max=0;
  for(let i=0;i<=80;i++){
    const x=left+(right-left)*i/80,values=scenarios.map(s=>interpolate(s,x));
    max=Math.max(max,Math.max(...values)-Math.min(...values));
  }
  const slope=max/(p.high-p.low);
  if(!Number.isFinite(slope))throw new Error('Précision insuffisante pour le balayage.');
  const center=Math.floor(specs.length/2);
  const ranking=p.rank?rankInputs(specs[center],p.curve,scenarios[center],progress):[];
  const f:Findings={scenarios,ranking,range:[left,right],effect:max,slope,paired,best,alternative,anomalies:[],notes};
  if(paired){
    if(best===0||best===scenarios.length-1)notes.push('Minimum au bord de la grille. L’optimum peut se trouver hors du domaine exploré.');
    if(scenarios.filter(s=>(s.fit!.chi2??s.fit!.rmse)===loss).length>1)notes.push('Minimum partagé. Le premier point est affiché, le paramètre est ambigu.');
    if(p.gaussian){
      f.interval=posterior(scenarios);
      notes.push('A priori uniforme sur les points discrets. Erreurs gaussiennes indépendantes et σ connus supposés. Quantiles 2,5 et 97,5 % conditionnels à cette grille et aux autres paramètres fixés.');
    }
    scan(f,paired);
  }else notes.push('Comparaison de simulations uniquement. Aucune calibration observationnelle.');
  return f;
}
const scope=globalThis as unknown as {onmessage:(e:MessageEvent<Experiment>)=>void;postMessage:(v:unknown)=>void};
scope.onmessage=e=>{
  try{scope.postMessage({result:{findings:calculate(e.data,progress=>scope.postMessage({progress}))}});}
  catch(error){scope.postMessage({error:error instanceof Error&&error.message?error.message:'Calcul impossible pour ce domaine.'});}
};

import { KM_PER_AU } from 'astronomy-engine';
import { dayMs } from '../../core/config';
import { sources } from '../../core/science-data';
import { constants, lookup, Params, Recipe, problem, defaults } from '../cosmic/registry';
import { solve } from '../cosmic/solve';
import { destinations, OrbitalTransferEngine, Transfer } from '../designer/transfer';

export type ScenarioKind='world'|'resource'|'mission';
export interface Field{key:string;name:string;unit:string;initial:number;min:number;max:number;options?:string[]}
const field=(key:string,name:string,unit:string,initial:number,min:number,max:number,options?:string[]):Field=>({key,name,unit,initial,min,max,options});
const model=lookup('world')!;
export const sites=[
  {body:'Mars',site:'Vastitas Borealis · Phoenix',year:2008,kind:'Observation in situ',finding:'Glace d’eau identifiée dans le sous-sol au site de la sonde.',
    lat:68.22,lon:-125.75,url:'https://science.nasa.gov/mission/mars-phoenix/',map:'https://science.nasa.gov/photojournal/phoenix-landing-site-indicated-on-global-view/'},
  {body:'Lune',site:'Cabeus · LCROSS',year:2009,kind:'Observation spectroscopique',finding:'Eau détectée dans le panache d’impact au voisinage du pôle Sud.',
    lat:-84.68,lon:-48.69,url:'https://science.nasa.gov/mission/lcross/',map:'https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=EAR-L-MMTO_CLIO-2-EDR-LCROSS-V1.0'},
  {body:'Mars',site:'Latitudes moyennes nord · SWIM',year:2023,kind:'Estimation cartographique',finding:'Indices de glace peu profonde déduits de plusieurs instruments orbitaux. Consulter la carte de probabilité.',
    lat:null,lon:null,url:'https://www.jpl.nasa.gov/news/nasa-is-locating-ice-on-mars-with-this-new-map/',map:'https://www.jpl.nasa.gov/images/pia26045-swim-map-shows-subsurface-water-ice-on-mars/'}
];
export interface ScenarioInput {title:string;objective:string;origin:string;values:Params;start:string;
  surface?:{id:string;label:string;values:Params};
}
interface Series {name:string;unit:string;values:number[]}
export interface Outcome {
  axis:string;times:number[];curves:Series[];metrics:[string,number,string][];notes:string[];limits:string;formula:string;
  refs:{name:string;url:string}[];stages?:{at:number;label:string}[];world?:Recipe;surface?:{metrics:Outcome['metrics'];notes:string[];limits:string;formula:string};site?:typeof sites[number];
}
const planetFields=model.fields.filter(f=>['mass','radius','axis','light','albedo','warming'].includes(f.key)).map(f=>({...f,name:f.label}));
const names=destinations.map(p=>p.name);
export const fields:Record<ScenarioKind,Field[]>={
  world:[...planetFields,field('people','Population initiale','unités',10000,1,1e8),field('years','Horizon','années',100,5,500),
    field('growth','Croissance potentielle','%/an',2,-5,8),field('area','Capteurs initiaux','km²',1,.001,1e5),
    field('build','Extension annuelle','%/an',2,0,8),field('wear','Dégradation','%/an',1,0,10),
    field('eff','Rendement effectif','%',20,1,90),field('need','Puissance par unité','kW',3,.1,100),
    field('tech','Gain annuel d’efficacité','%',.5,0,5),field('stock','Stock de matière','t',50000,0,1e10),
    field('ore','Matière par surface','t/km²',500,1,50000),field('supply','Renouvellement du stock','t/an',5,0,1e8),
    field('target','Température de référence fictive','K',285,50,500),field('strain','Surcoût par kelvin','%/K',.2,0,5)],
  resource:[field('site','Contexte','',0,0,sites.length-1,sites.map(s=>s.site)),field('days','Durée','jours',90,1,1000),
    field('mass','Matériau accessible supposé','t',200,0,1e7),field('grade','Teneur hypothétique en eau','%',2,0,100),
    field('recovery','Taux de récupération','%',60,0,100),field('rate','Capacité de traitement','kg/j',1200,1,1e7),
    field('specific','Énergie par kg traité','kWh/kg',.8,.001,10000),field('power','Puissance installée','kW',40,.01,1e7),
    field('uptime','Disponibilité','%',60,0,100),field('demand','Objectif en eau','kg/j',15,0,1e6)],
  mission:[field('from','Départ','',names.indexOf('Terre')>=0?names.indexOf('Terre'):2,0,names.length-1,names),
    field('to','Destination','',names.indexOf('Mars')>=0?names.indexOf('Mars'):3,0,names.length-1,names),
    field('window','Fenêtre théorique','',0,0,2,['Première','Deuxième','Troisième']),
    field('dry','Masse sèche hors charge utile','kg',1500,1,1e7),field('payload','Charge utile','kg',350,0,1e7),
    field('isp','Impulsion spécifique supposée','s',430,150,5000),field('margin','Marge de sensibilité Δv','%',10,0,50),
    field('power','Charge électrique continue','kW',2,0,1e5),field('delay','Délai aller maximal souhaité','min',20,.1,10000)]
};
export function initial(kind:ScenarioKind):ScenarioInput{
  return {title:{world:'Monde fictif A',resource:'Installation théorique A',mission:'Architecture simulée A'}[kind],
    objective:'',origin:'Hypothèses modifiables · valeurs pédagogiques',start:new Date().toISOString().slice(0,10),
    values:Object.fromEntries(fields[kind].map(f=>[f.key,f.initial]))};
}
export function validate(kind:ScenarioKind,input:ScenarioInput):string{
  if(typeof input.origin!=='string'||typeof input.title!=='string'||typeof input.objective!=='string'||!input.values)
    return 'Le scénario est incomplet.';
  for(const f of fields[kind]){
    const v=input.values[f.key];
    if(!Number.isFinite(v)||v<f.min||v>f.max||((f.options||['years','days'].includes(f.key))&&!Number.isInteger(v)))
      return f.name+' · valeur '+(f.options||['years','days'].includes(f.key)?'entière ':'')+'entre '+f.min+' et '+f.max+'.';
  }
  if(kind==='mission'){
    if(input.surface){
      const values=input.surface.values;
      if(validate('resource',{...input,values,surface:undefined})||sites[values['site']].body!==names[input.values['to']])
        return 'Le bilan choisi doit correspondre à la destination de cette mission.';
    }
    if(input.values['from']===input.values['to'])return 'Choisissez deux destinations différentes.';
    if(!/^\d{4}-\d{2}-\d{2}$/.test(input.start)||!Number.isFinite(Date.parse(input.start))||input.start<'1800-01-01'||input.start>'2050-12-31')return 'Date de référence entre 1800 et 2050 requise.';
  }
  return '';
}
function series(name:string,unit:string):Series{return {name,unit,values:[]};}
export function society(input:ScenarioInput):Outcome{
  const p=input.values,params=defaults(model);
  for(const f of planetFields)params[f.key]=p[f.key];
  // Keep the full provenance in the archived input. The solver limits its source field to 1000 characters.
  const world={name:'Monde fictif',model:model.id,version:model.version,params,source:input.origin.slice(0,1000)};
  if(problem(model,params))throw new Error('Conditions planétaires incompatibles.');
  const r=solve(world,()=>{}),temperature=r.metrics[3].value;
  const flux=constants.sunLum*p['light']/(4*Math.PI*(constants.au*p['axis'])**2);
  const penalty=1+Math.abs(temperature-p['target'])*p['strain']/100;
  const times:number[]=[],population=series('Population abstraite','unités'),inventory=series('Stock','t'),
    power=series('Production moyenne','MW'),coverage=series('Couverture du besoin','%'),surface=series('Surface en service','km²');
  let n=p['people'],stock=p['stock'],area=p['area'],shortage:number|undefined;
  for(let i=0;i<=p['years'];i++){
    const efficiency=Math.max(.25,(1-p['tech']/100)**i);
    const mw=area*flux*p['eff']/400;
    const demand=n*p['need']*penalty*efficiency/1000;
    const share=demand>0?Math.min(1,mw/demand):1;
    if(share<1&&shortage===undefined)shortage=i;
    times.push(i);population.values.push(n);inventory.values.push(stock);power.values.push(mw);coverage.values.push(share*100);surface.values.push(area);
    if(i===p['years'])break;
    stock+=p['supply'];
    const installed=Math.min(stock/p['ore'],area*p['build']/100);
    area=area*(1-p['wear']/100)+installed;stock=Math.max(0,stock-installed*p['ore']);
    n*=1+p['growth']/100-.15*(1-share);
  }
  return {times,axis:'Années simulées',curves:[population,coverage,power,inventory,surface],world,
    metrics:[['Gravité',r.metrics[0].value,'m/s²'],['Équilibre radiatif',r.metrics[2].value,'K'],['Température supposée',temperature,'K'],
      ['Population finale',n,'unités'],['Stock final',stock,'t'],['Puissance finale',power.values.at(-1)!,'MW']],
    formula:'Flux incident moyen S/4. Puissance = surface × rendement × S/4. Évolution annuelle N′ = N × (1 + croissance − 0,15 × fraction non couverte).',
    notes:[shortage===undefined?'Pas de déficit sur cet horizon.':'Premier déficit énergétique en année '+shortage+'.',
      'La matière limite les installations. Le gain de rendement réduit au plus de 75 % la demande unitaire. La pénalité thermique porte sur l’écart absolu à la référence.',...r.notes],
    limits:'Civilisation imaginaire. Orbite circulaire, moyenne sphérique, hypothèses sociales arbitraires, incertitudes non quantifiées, sans modèle de climat, d’habitabilité ou de survie réelle.',
    refs:model.references.map(url=>({name:'Modèle planétaire',url}))};
}
export function resources(input:ScenarioInput):Outcome{
  const p=input.values,site=sites[p['site']],available=p['power']*24*p['uptime']/100;
  const rate=Math.min(p['rate'],available/p['specific']),yieldRate=p['grade']*p['recovery']/10000;
  const times:number[]=[],water=series('Eau récupérée cumulée','kg'),energy=series('Énergie consommée','kWh'),
    balance=series('Solde cumulé','kg'),remaining=series('Matériau restant','t');
  for(let i=0;i<=p['days'];i++){
    const treated=Math.min(p['mass']*1000,rate*i),product=treated*yieldRate;
    times.push(i);water.values.push(product);energy.values.push(treated*p['specific']);balance.values.push(product-i*p['demand']);
    remaining.values.push((p['mass']*1000-treated)/1000);
  }
  const notes=[rate<p['rate']?'La puissance limite le débit.':'Le débit nominal limite le traitement.'];
  if(remaining.values.at(-1)===0)notes.push('Stock supposé épuisé sur cet horizon.');
  if(balance.values.at(-1)!<0)notes.push('L’objectif cumulé dépasse la production calculée.');
  return {times,axis:'Jours simulés',curves:[water,balance,energy,remaining],site,
    metrics:[['Capacité avant épuisement',rate,'kg/j'],['Énergie disponible',available,'kWh/j'],['Eau calculée',water.values.at(-1)!,'kg'],
      ['Énergie utilisée',energy.values.at(-1)!,'kWh'],['Solde',balance.values.at(-1)!,'kg']],
    notes,formula:'Masse traitée = min(stock, durée × min(débit, énergie quotidienne / coût spécifique)). Eau = masse traitée × teneur × récupération.',
    limits:'Stock, teneur et rendement hypothétiques, indépendants du site documentaire. Incertitudes non quantifiées. Aucune réserve exploitable établie. Transport, contamination et protection du site restent à étudier.',
    refs:[{name:'NASA · '+site.site,url:site.url},{name:'Localisation ou carte',url:site.map}]};
}
export function trajectory(engine:OrbitalTransferEngine,input:ScenarioInput){
  const p=input.values;
  return engine.calculate(destinations[p['from']],destinations[p['to']],Date.parse(input.start+'T00:00:00Z'));
}
export function mission(input:ScenarioInput,t:Transfer):Outcome{
  const p=input.values,launch=t.launches[p['window']],arrival=Math.round(launch+t.duration*dayMs);
  const gas=(factor:number)=>(p['dry']+p['payload'])*Math.expm1(t.deltaV*1000*factor/(9.80665*p['isp']));
  const times:number[]=[],delay=series('Délai vers la planète de départ','min'),round=series('Aller-retour sans traitement','min'),
    solar=series('Distance au Soleil','ua'),energy=series('Consommation électrique cumulée','kWh');
  for(let i=0;i<=160;i++){
    const {origin,ship}=t.position(i/160),days=t.duration*i/160;
    const lag=Math.hypot(ship.x-origin.x,ship.y-origin.y)*KM_PER_AU*1000/constants.c/60;
    times.push(days);delay.values.push(lag);round.values.push(2*lag);solar.values.push(Math.hypot(ship.x,ship.y));energy.values.push(p['power']*24*days);
  }
  const max=Math.max(...delay.values),budget=gas(1+p['margin']/100),notes=[t.trace.uncertainty,
    'Écart de sensibilité en ergols · '+(budget-gas(1)).toPrecision(4)+' kg. La marge déclarée ne constitue pas un intervalle de confiance.'];
  if(max>p['delay'])notes.push('Le délai aller dépasse le seuil choisi.');
  if(gas(1)>9*(p['dry']+p['payload']))notes.push('Fraction idéale d’ergols supérieure à 90 %. Architecture à réexaminer.');
  const out:Outcome={axis:'Temps de vol · jours',times,curves:[delay,round,solar,energy],notes,
    metrics:[['Durée',t.duration,'j'],['Δv héliocentrique',t.deltaV,'km/s'],['Ergols idéaux',gas(1),'kg'],['Ergols avec marge',budget,'kg'],
      ['Délai maximal échantillonné',max,'min'],['Énergie en vol',energy.values.at(-1)!,'kWh']],
    stages:[{label:'Départ simulé · '+t.from.name,at:launch},{label:'Mi-parcours en temps',at:Math.round((launch+arrival)/2)},{label:'Arrivée idéale · '+t.to.name,at:arrival}],
    formula:'Transfert de Hohmann. Délai = distance instantanée / c. Ergols = masse finale × (exp(Δv / (g₀ Isp)) − 1).',
    limits:'Scénario pédagogique à deux corps. Orbites circulaires coplanaires, orientation relative, occultations et pertes ignorées. Ni lancement de surface ni manœuvres de capture locale. Aucune commande de vol.',
    refs:[sources.transfer,{name:'JPL · orbites approchées',url:'https://ssd.jpl.nasa.gov/planets/approx_pos.html'},
      {name:'NASA Glenn · équation idéale',url:'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/'}]};
  if(arrival>=Date.UTC(2051,0,1))notes.push('Horizon au-delà de 2050. Les axes sont figés à leur valeur de référence J2000.');
  if(input.surface){
    const values=input.surface.values,ground=resources({...input,values,surface:undefined});
    out.surface={metrics:ground.metrics,notes:ground.notes,formula:ground.formula,limits:ground.limits};
    out.stages!.push({label:'Fin du scénario au sol · '+values['days']+' j après arrivée',at:arrival+values['days']*dayMs});
    out.refs.push(...ground.refs);
    out.limits+=' Installation au sol supposée préexistante. Aucun calcul de descente ou de déploiement. Les ressources produites après arrivée ne réduisent pas la masse au départ.';
  }
  return out;
}

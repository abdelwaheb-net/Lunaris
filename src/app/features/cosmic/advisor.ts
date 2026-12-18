import { Injectable, inject } from '@angular/core';
import { normalize } from '../../core/body-facts';
import type { Answer } from '../assistant/intelligence';
import { Lab, draft, numberLabel, Run } from './lab';
import { Model, models, problem } from './registry';

const patterns:Record<string,RegExp>={
  web:/filament|toile cosmique|reseau de matiere/,expansion:/expansion|cosmologi|hubble|energie sombre|age cosmique/,
  decay:/friction dynamique|fusion mineure|fusion galactique/,encounter:/galaxi|galactiq|rencontre|fusion/,halo:/halo|matiere noire|courbe de rotation/,
  hole:/trou noir|schwarzschild|horizon gravitationnel/,lens:/lentille|microlens/,
  binary:/binaire compacte|inspirale|onde.? gravitationnelle/,pulsar:/pulsar|etoile a neutrons/,shell:/supernova/,
  jet:/jet relativiste|superlumini/,world:/exoplanete|monde|climat|atmosphere|insolation|planetaire/,
  particle:/particule|energie cinetique|lorentz|relativite restreinte/,star:/thermique stellaire|etoile|luminosite stellaire/,
  orbit:/kepler|orbite|satellite/
};
export const skills:Record<string,string>={
  'Cosmology Modeling':'Expansion et déformation comobile','Galaxy Evolution':'Rencontre et courbe de rotation',
  'Black Hole Physics':'Horizon et horloges statiques','Relativity':'Lentilles, inspirale et relativité restreinte',
  'Exoplanet Modeling':'Insolation et bilan radiatif','Stellar Physics':'Étoiles et rémanents',
  'Orbital Simulation':'Paramètres orbitaux','Model Validation':'Cohérence des entrées et des résultats'
};
export function recommend(text:string){
  const q=normalize(text);
  const hits=models.filter(m=>patterns[m.id].test(q)||q.includes(normalize(m.name)));
  return hits.sort((a,b)=>Number(q.includes(normalize(b.name)))-Number(q.includes(normalize(a.name)))||
    Number(['halo','pulsar','decay'].includes(b.id))-Number(['halo','pulsar','decay'].includes(a.id)));
}
export function prepare(m:Model,text:string){
  const s=draft(m),warnings:string[]=[],specified:string[]=[];
  const terms=normalize(text).matchAll(/\b([a-z]+)\s*=\s*([^\s;]+)/g);
  for(const [,key,value] of terms){
    if(!m.fields.some(f=>f.key===key)){warnings.push('Paramètre inconnu · '+key);continue;}
    if(specified.includes(key))warnings.push('Clé répétée · '+key);
    specified.push(key);
    const n=Number(value.replace(',','.'));
    if(!Number.isFinite(n)){warnings.push('Nombre illisible · '+key);continue;}
    s.params[key]=n;
  }
  const issue=problem(m,s.params);if(issue)warnings.push(issue);
  s.source='Préparation locale · paramètres explicites '+(specified.join(', ')||'aucun')+' · autres valeurs initiales hypothétiques';
  return {spec:s,warnings};
}
@Injectable({providedIn:'root'})
export class Advisor{
  private readonly db=inject(Lab);
  analyze(r:Run){
    const out=r.result;if(!out)return [];
    const notes=out.curves.map(c=>{
      const max=Math.max(...c.values),min=Math.min(...c.values);
      return c.label+' · de '+numberLabel(min)+' à '+numberLabel(max)+' '+c.unit+' · maximum échantillonné à '+
        numberLabel(out.x.values[c.values.indexOf(max)])+' '+out.x.unit;
    });
    if(out.x.values.some((x,i,v)=>!Number.isFinite(x)||i>0&&x<=v[i-1])||
      out.curves.some(c=>c.values.length!==out.x.values.length||c.values.some(v=>!Number.isFinite(v))))notes.push('Anomalie de grille ou de valeur.');
    if(r.spec.model==='encounter'&&out.metrics[1].value>.01)notes.push('Dérive de l’énergie supérieure au seuil indicatif de 1 %. Interpréter la trajectoire avec prudence.');
    if(r.spec.model==='world'&&out.metrics[6].value>=1)notes.push('Accélération centrifuge supérieure ou égale à g à l’équateur. Configuration non cohérente.');
    const study=this.db.comparisons().find(v=>v.run===r.id);
    notes.push(study?'Comparaison · '+study.count+' mesures · RMSE '+numberLabel(study.rmse)+' '+study.unit+' · dossier '+study.trace:'Aucune mesure appariée à cette exécution.');
    return [...notes,...out.notes];
  }
  answer(agent:string,text:string):Answer|null{
    const validation=agent==='Model Validation';
    const requested=recommend(text).filter(m=>validation||m.agent===agent);
    const m=requested[0]??models.find(x=>x.id===this.db.current()?.spec.model&&(validation||x.agent===agent));
    if(!m)return null;
    const proposal=prepare(m,text),run=this.db.completed().find(r=>r.spec.model===m.id);
    return {title:agent+' · '+m.name,route:'/modelisation',sources:m.references.map((url,i)=>({url,name:m.name+' · '+(i+1)})),
      lines:[m.description,m.formula,m.validity,...proposal.warnings,m.limits,
        ...(run?['Dernière exécution distincte du brouillon · '+run.spec.name+' · '+run.trace,...this.analyze(run)]:['Aucun calcul correspondant dans cet onglet.'])]};
  }
  readonly tools=Object.keys(skills).map(name=>({
    name,match:name==='Model Validation'?/valider le modele|coherence du modele/:
      new RegExp('(?:modeliser|simuler|simulation|modelisation).*(?:'+models.filter(m=>m.agent===name).map(m=>patterns[m.id].source).join('|')+')'),
    run:(text:string)=>this.answer(name,text)
  }));
}

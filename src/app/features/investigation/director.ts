import { Injectable, inject } from '@angular/core';
import { normalize } from '../../core/body-facts';
import { AiAgentRegistry } from '../assistant/agents';
import { recommend } from '../cosmic/advisor';
import { numberLabel } from '../cosmic/lab';
import { conflicts } from './literature';
import { AgentNote, Study, gaps, lastStage, workflow } from './study';
import { output } from './protocol';

const specialists:Record<string,string>={
  'Cosmology Modeling':'Cosmology','Galaxy Evolution':'Deep Space','Stellar Physics':'Stellar Physics',
  'Black Hole Physics':'Black Hole Physics','Relativity':'Relativity','Exoplanet Modeling':'Exoplanet','Orbital Simulation':'Orbital Simulation'
};
export function planFor(s:Study){
  const ch=output(s.protocol),f=s.model.fields.find(x=>x.key===s.protocol.key)!;
  const parts=s.question.split(/[?;]+|\s+et (?=comment|pourquoi|quel|dans quelle|peut)/i).map(t=>t.trim()).filter(Boolean);
  return parts.map(question=>{
    const suggested=recommend(question);
    const m=suggested.find(x=>x.id===s.model.id)??suggested[0]??s.model;
    const tasks=m.id===s.model.id?[
      'Rechercher les valeurs publiées de '+ch.name+' et vérifier leur domaine en '+ch.axis+'.',
      'Faire varier '+f.label+' en '+f.unit+' et vérifier si les prédictions se séparent de plus de '+s.protocol.threshold+' '+ch.yUnit+'.',
      'Confronter les écarts aux incertitudes, examiner les résidus et demander une mesure indépendante.'
    ]:['Ouvrir une investigation distincte avec '+m.name+'.','Vérifier les hypothèses · '+m.validity,'Les résultats du dossier courant ne tranchent pas cette sous-question.'];
    return {question,model:m.name,responsible:m.agent,tasks,sources:m.references,match:suggested.length?'Suggestion lexicale':'Modèle choisi à confirmer'};
  });
}
function rankedEvidence(s:Study){
  const terms=new Set(normalize(s.question+' '+(s.object?.name??'')+' '+s.model.name).split(/[^a-z0-9]+/).filter(w=>w.length>3));
  return s.articles.map(a=>{
    const text=normalize([a.title,a.method,a.summary,a.result].join(' '));
    return {a,hits:[...terms].filter(w=>text.includes(w))};
  }).sort((a,b)=>b.hits.length-a.hits.length).slice(0,6).map(({a,hits})=>
    a.title+' · '+(hits.join(', ')||'aucun terme commun')+' · '+(a.result||a.summary||'métadonnées seulement')+' · '+a.url);
}
export function discrepancies(s:Study){
  const f=s.result?.findings,c=f?.paired;
  const flags=conflicts(s.articles);
  if(c&&c.rmse>s.protocol.tolerance)flags.push('La RMSE du scénario retenu dépasse la tolérance déclarée. Vérifier unités, calibration et hypothèses.');
  if(c&&f?.alternative&&f.alternative.rmse<c.rmse)flags.push('La variante '+f.alternative.label+' a une RMSE inférieure au même point de grille.');
  if(s.result?.identical===false)flags.push('Le recalcul local diffère de la sortie précédente.');
  if(s.result&&s.decisions.some(d=>d.stage==='Résultat validé par expertise'&&
      d.target===s.theories[s.result!.findings.effect>s.protocol.threshold?0:1].id))flags.push('Une décision déclarée contredit le critère numérique. Réexaminer la portée de la décision.');
  return flags;
}
export function synthesis(s:Study){
  const f=s.result?.findings,c=f?.paired,p=s.protocol,o=output(p);
  const lines=[s.question,'Modèle '+s.model.name+' '+s.model.version+' · '+s.model.fidelity,
    p.key+' de '+p.low+' à '+p.high+' '+s.model.fields.find(f=>f.key===p.key)!.unit+' sur '+p.count+' points. Grandeur étudiée · '+o.name+' ('+o.yUnit+').'];
  if(f){
    lines.push('Écart maximal simulé '+numberLabel(f.effect)+' '+o.yUnit+' sur le domaine commun. Critère numérique compatible avec '+
      (f.effect>p.threshold?'H1':'H0')+' au seuil '+p.threshold+'. Ce constat concerne la grille uniquement.');
    if(c&&f.best!==undefined)lines.push('Mesures '+s.data?.source+' · '+c.rows.length+' paires, '+c.outside.length+' exclusions. '+
      p.key+' retenu '+numberLabel(f.scenarios[f.best].parameter)+' par minimum de '+(c.chi2===null?'RMSE':'χ²')+
      '. RMSE '+numberLabel(c.rmse)+' '+c.unit+' · '+f.anomalies.length+' écarts à examiner.');
    const critical=f.ranking.find(r=>r.impact!==null);
    if(critical&&critical.impact!==null&&critical.impact>0)lines.push('Écart local maximal à ±5 % pour '+critical.key+' · '+numberLabel(critical.impact)+' '+o.yUnit+'.');
    if(f.interval)lines.push('Intervalle crédible discret central à 95 % · '+f.interval.map(numberLabel).join(' – '));
    lines.push(...f.notes);
  }
  if(s.slots.length)lines.push('Programme local proposé · '+s.slots.length+' créneaux. Aucune acquisition déduite.');
  if(s.articles.length)lines.push('Bibliographie retenue · '+s.articles.length+' notices.',...s.articles.map(a=>a.title+' · '+a.url));
  return [...lines,...discrepancies(s),...gaps(s),s.model.limits,'Revue humaine déclarée · '+lastStage(s,'résultat')+'. Aucun lien causal établi.'];
}
@Injectable({providedIn:'root'})
export class Director{
  private readonly tools=inject(AiAgentRegistry);
  async examine(s:Study){
    const notes:AgentNote[]=[],at=Date.now(),query=normalize(s.question+' '+(s.object?.name??''));
    const add=(name:string,role:string,tools:string,lines:string[],limits:string,sources:string[])=>{
      notes.push({name,role,tools,lines,limits,sources,at});
    };
    const m=s.model,fields=m.fields.map(f=>f.label+' = '+s.protocol.spec.params[f.key]+' '+f.unit);
    add(m.agent,'Décrire les dépendances physiques','Registre '+m.id+'@'+m.version,[m.formula,m.validity,...fields],m.limits,m.references);
    const domain=specialists[m.agent];
    const selected=this.tools.agents.filter(a=>a.name!==m.agent&&(a.name===domain||
      ['Space Weather','Solar','Planetary','Observation','Satellite','Lunar'].includes(a.name)&&a.match.test(query)));
    for(const tool of selected.slice(0,4)){
      try{
        const answer=await tool.run(query);
        add(tool.name,'Contextualiser la question',tool.name,answer?[answer.title,...answer.lines.slice(0,8)]:['Aucune donnée adaptée.'],
          'Contexte chargé dans Lunaris. Contrôler la cible et la date avant toute association.',answer?.sources?.map(c=>c.url)??[]);
      }catch{add(tool.name,'Contextualiser la question',tool.name,[],'Outil indisponible.',[]);}
    }
    const f=s.result?.findings,c=f?.paired;
    add('Scientific Data','Contrôler la série','Import CSV et contrôle de provenance',s.data?
      [s.data.file+' · '+s.data.version,s.data.digest,'Vérification déclarée · '+(s.data.checkedBy||'en attente')]:['Mesures absentes.'],
      'Une empreinte ne certifie pas la source.',s.data?[s.data.source]:[]);
    add('Literature Review','Recenser les contraintes','Notices sélectionnées et intervalles PS',
      [...rankedEvidence(s),...conflicts(s.articles)],
      'Corpus limité aux références retenues. Vérifier le texte original.',s.articles.map(a=>a.url));
    add('Simulation','Préparer les scénarios','Grille univariée',[s.theories[0].check,...(f?f.notes:[])],
      'Les autres variables restent fixes.',m.references);
    add('Statistical Analysis','Contrôler les écarts','Analyse des paires',c?
      ['Biais '+numberLabel(c.bias)+' '+c.unit,'RMSE '+numberLabel(c.rmse)+' '+c.unit,...discrepancies(s)]:['Aucune série appariée.'],
      'Ajustement exploratoire sur les mesures de calibration.',s.result?[s.result.trace]:[]);
    add('Scientific Verification','Examiner les lacunes','Historique et critères',[...gaps(s),...discrepancies(s)],
      'Examen humain indispensable.',s.decisions.map(d=>d.reference).filter(Boolean));
    add('Research Coordination','Ordonner les travaux','Suivi du dossier',workflow(s).filter(w=>!w.detail).map(w=>w.name),
      'Aucune opération externe autorisée par les agents.',[s.id]);
    return notes;
  }
}

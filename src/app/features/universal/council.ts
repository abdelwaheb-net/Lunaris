import { Injectable, inject } from '@angular/core';
import { normalize } from '../../core/body-facts';
import { Journal } from '../investigation/journal';
import { discrepancies, planFor } from '../investigation/director';
import { workflow, gaps } from '../investigation/study';
import { Lab } from '../cosmic/lab';
import { InstrumentTelemetry, NetworkStore } from '../network/network';
import { Records } from './records';
import type { Answer } from '../assistant/intelligence';

export const responsibilities:Record<string,string>={
  'Direction scientifique':'Objectifs et tâches du dossier ouvert',
  'Bibliographie':'Sources retenues et résumé déclaré',
  'Contrôle statistique':'Confrontation aux mesures et divergences',
  'Simulation':'État des calculs, hypothèses et domaines',
  'Infrastructure':'Matériel déclaré, disponibilité et charge',
  'Éthique scientifique':'Limites des preuves et autorisations manquantes',
  'Coordination des missions':'Études de mission du projet actif'
};
const triggers:Record<string,RegExp>={
  'Direction scientifique':/recherch|hypothese|protocole/,
  'Bibliographie':/publication|article|litterature|source/,
  'Contrôle statistique':/statist|residu|calibr|ecart/,
  'Simulation':/simul|modele|calcul/,
  'Infrastructure':/observatoire|instrument|ressource/,
  'Éthique scientifique':/valid|partag|confiance|ethique/,
  'Coordination des missions':/mission|transfert/
};
export const advisory=Object.keys(responsibilities);
export const restrictions='Lecture locale uniquement. Aucune écriture, publication, validation ni commande matérielle par un agent.';
@Injectable({providedIn:'root'})
export class Council{
  readonly journal=inject(Journal);
  readonly records=inject(Records);
  readonly lab=inject(Lab);
  private readonly network=inject(NetworkStore);
  private readonly telemetry=inject(InstrumentTelemetry);
  matches(text:string){
    const q=normalize(text);
    return advisory.filter(name=>triggers[name]?.test(q));
  }
  conflicts(){
    const s=this.journal.study();return s?discrepancies(s):[];
  }
  scope(){return [this.records.space.active()?.id,this.journal.study()?.id,this.journal.study()?this.journal.head():''].join('/');}
  consult(name:string):Answer|null{
    const s=this.journal.study(),f=s?.result?.findings,c=f?.paired;
    const lines:string[]=[];
    let route='/investigation';
    const sources=s?.model.references.map(url=>({name:s.model.name,url}))??[];
    switch(name){
      case 'Direction scientifique':
        if(s)lines.push(...planFor(s).flatMap(p=>[p.question,...p.tasks]),...workflow(s).filter(v=>!v.detail).map(v=>v.owner+' · '+v.name));
        break;
      case 'Bibliographie':
        sources.length=0;
        if(s)for(const a of s.articles){lines.push(a.title+' · '+(a.result||a.summary||'Notice seule'));sources.push({name:a.title,url:a.url});}
        break;
      case 'Contrôle statistique':
        if(c&&f)lines.push(c.rows.length+' paires · RMSE '+c.rmse.toPrecision(5)+' '+c.unit,'Exclusions · '+c.outside.length,
          'Écarts à vérifier · '+f.anomalies.length,...f.notes,...this.conflicts());
        break;
      case 'Simulation':
        route='/calculs';lines.push(this.lab.pool.active()+' workers occupés, '+this.lab.pool.pending()+' tâches en attente.');
        if(s)lines.push(s.model.name+' · '+s.model.fidelity,s.model.limits);
        break;
      case 'Infrastructure':
        route='/reseau';lines.push(this.network.here().length+' instruments enregistrés au site actif.',this.telemetry.status());
        break;
      case 'Éthique scientifique':
        route='/gouvernance';lines.push(...(s?gaps(s):['Dossier non sélectionné.']),this.records.incidents().length+' incidents ouverts dans le projet.',
          'Avant diffusion, retirer les données personnelles et vérifier les droits sur chaque source.');
        break;
      case 'Coordination des missions':
        route='/itineraires';sources.length=0;
        for(const doc of this.records.missions().slice(0,6)){
          lines.push(doc.title+' · '+doc.summary+' · v'+doc.version);
          sources.push(...doc.citations);
        }
        break;
      default:return null;
    }
    if(!lines.length)return null;
    return {title:responsibilities[name],route,lines:[...lines,restrictions],sources:['Infrastructure','Éthique scientifique'].includes(name)?[]:sources};
  }
}

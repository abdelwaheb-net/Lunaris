import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CosmicRelationshipService } from '../graph/cosmic-graph';
import { normalize } from '../../core/body-facts';
import { Study, gaps, lastStage } from './study';
import { discrepancies } from './director';

interface Link {from:string;to:string;label:string;source:string;status:string;url?:string}
function relationships(s:Study){
  const rows:Link[]=[],question='Question · '+s.question,model=s.model.name,experiment='Protocole · '+s.id;
  function link(from:string,label:string,to:string,source:string,status:string,url?:string){
    rows.push({from,label,to,source,status,url});
  }
  link(s.author,'coordonne',question,s.id,'Responsabilité déclarée');
  link(question,'explorée par',experiment,s.id,s.approved?'Approuvé localement':'Proposé');
  link(experiment,'utilise',model,s.model.version,s.model.fidelity,s.model.references[0]);
  link(model,'décrit',s.model.domain+' · '+s.model.formula,s.model.name,s.model.validity,s.model.references[0]);
  if(s.object)link(question,'concerne',s.object.name,s.object.source.name,'Sélection manuelle',s.object.source.url);
  for(const h of s.theories){
    link(question,'propose',h.claim,h.id,lastStage(s,h.id));
    link(h.claim,'éprouvée par',experiment,h.id,lastStage(s,h.id));
  }
  for(const paper of s.articles){
    link(question,'cite',paper.title,paper.origin,'Notice à vérifier',paper.url);
    for(const ref of paper.references)link(paper.title,'référence',ref,paper.url,'Métadonnée DOI',ref);
  }
  if(s.data)link(experiment,'compare',s.data.file,s.data.source+' · '+s.data.version,s.data.checkedBy?'Provenance relue':'À examiner');
  for(const slot of s.slots){
    link(question,'oriente',slot.target,slot.site,'Créneau proposé');
    link(slot.target,'observable avec',slot.device,slot.site+' · '+new Date(slot.at).toISOString(),'À confirmer');
  }
  if(s.result){
    const sim='Simulation · '+s.result.id;
    link(experiment,'exécuté par',sim,s.result.trace,'Calcul local');
    link(sim,'produit','Amplitude · '+s.result.findings.effect+' '+s.result.findings.scenarios[0].y.unit,s.result.trace,lastStage(s,'résultat'));
    for(const hit of s.result.findings.anomalies)link(sim,'signale','Ligne '+hit.line,s.result.trace,lastStage(s,'Ligne '+hit.line));
    if(s.result.repeats)link(sim,'répète',s.result.repeats,s.result.trace,s.result.identical?'Sortie identique':'Divergence');
  }
  for(const note of s.notes)link(note.by,note.kind,note.subject,note.text,'Contribution déclarée');
  for(const d of s.decisions)link(d.by,'examine',d.target,d.text,d.stage,d.reference);
  return rows;
}
@Component({
  selector:'app-evolution',imports:[RouterLink],styleUrl:'./research.css',
  template:`
    <div class="research-grid">
      <section class="panel stack">
        <p class="kicker">Jumeau de recherche</p>
        @if(study().object;as object){
          <h2>{{ object.name }}</h2><p>{{ object.type }} · {{ object.detail }}</p>
          <a [href]="object.source.url" target="_blank" rel="noopener noreferrer">{{ object.source.name }} ↗</a>
          @if(object.route){<a [routerLink]="object.route">Consulter les données disponibles →</a>}
          @for(n of neighbors();track $index){
            <div class="rule"><a routerLink="/connaissances" [queryParams]="{objet:n.neighbor.name}">{{ n.neighbor.name }}</a>
              <small> · {{ n.edge.label }} · {{ n.edge.proposed?'proposé':'référencé' }} · {{ n.edge.source.name }}</small></div>
          }
        }@else{<h2>{{ study().model.name }}</h2><p>Investigation sans objet associé. Le catalogue permet de démarrer une étude centrée sur une cible.</p>}
        <a routerLink="/connaissances">Explorer le graphe cosmique →</a>
        <h3>Éléments à approfondir</h3>
        @for(line of flags();track $index){<p>{{ line }}</p>}
      </section>
      <section class="panel stack">
        <p class="kicker">{{ links().length }} relations · version {{ study().revision }}</p><h2>Graphe des preuves</h2>
        <label>Explorer un voisinage<input #q type="search" placeholder="Objet, mesure, chercheur…" [value]="term()" (input)="term.set(q.value)"></label>
        <button (click)="term.set('')">Toutes les relations</button>
        <div class="scroller graph">
          @for(e of visible();track $index){
            <article class="note stack">
              <button (click)="term.set(e.from)">{{ e.from }}</button>
              <small>↓ {{ e.label }} · {{ e.status }}</small>
              <button (click)="term.set(e.to)">{{ e.to }}</button>
              @if(e.url){<a [href]="e.url" target="_blank" rel="noopener noreferrer">{{ e.source }} ↗</a>}@else{<small>{{ e.source }}</small>}
            </article>
          }@empty{<p>Aucun lien pour cette sélection.</p>}
        </div>
      </section>
    </div>`
})
export class EvolutionComponent{
  readonly study=input.required<Study>();readonly term=signal('');
  private readonly graph=inject(CosmicRelationshipService);
  readonly links=computed(()=>relationships(this.study()));
  readonly neighbors=computed(()=>this.graph.neighbors(this.study().object?.name??'').slice(0,12));
  readonly visible=computed(()=>this.links().filter(e=>normalize(e.from+' '+e.to+' '+e.label).includes(normalize(this.term()))));
  readonly flags=computed(()=>[...gaps(this.study()),...discrepancies(this.study()),...this.study().notes.filter(n=>n.kind==='Désaccord').map(n=>n.text)]);
}

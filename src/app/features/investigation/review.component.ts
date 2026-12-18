import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Investigation } from './investigation';
import { profiles, Study, stages, lastStage } from './study';
import { discrepancies, synthesis } from './director';
import { numberLabel } from '../cosmic/lab';
import { ReportHandoff } from './handoff';
import { config } from '../../core/config';

@Component({
  selector:'app-study-review',imports:[RouterLink],styleUrl:'./research.css',
  template:`
    @let s=study(); @let j=engine.journal;
    <div class="research-grid">
      <section class="panel stack">
        <p class="kicker">Comité de revue · déclarations locales</p>
        <h2>{{ status(s,'résultat') }}</h2>
        <p>Vérifiez l’étalonnage, les unités, les données manquantes, les hypothèses concurrentes et la sensibilité au pas. Un écart mérite examen, sans constituer une découverte.</p>
        @if(s.result;as r){
          <p>{{ r.identical===undefined?'Recalcul à effectuer':r.identical?'Recalcul local identique':'Recalcul divergent' }} · {{ r.id }}</p>
          @if(r.findings.paired;as c){
            <p>{{ c.rows.length }} mesures utilisées · {{ c.outside.length }} exclues · {{ c.chi2===null?'Incertitudes absentes':'Incertitudes déclarées' }}</p>
            <div class="scroller">
              @for(hit of r.findings.anomalies;track hit.line){
                <p class="alert">Ligne {{ hit.line }} · score médian modifié {{ fmt(hit.score) }} · {{ status(s,'Ligne '+hit.line) }}</p>
              }@empty{<small>Aucun signalement disponible. Vérifiez la taille de série et la dispersion.</small>}
            </div>
            <a href="https://www.itl.nist.gov/div898/handbook/eda/section3/eda35h.htm" target="_blank" rel="noopener noreferrer">Méthode de détection · NIST ↗</a>
          }
          @for(flag of issues();track $index){<p class="alert">{{ flag }}</p>}
          <label>Élément examiné<select #target>
            <option value="résultat">Résultat</option>
            @for(hit of r.findings.anomalies;track hit.line){<option [value]="'Ligne '+hit.line">Signalement · ligne {{ hit.line }}</option>}
            @for(h of s.theories;track h.id){<option [value]="h.id">H{{ $index }} · {{ status(s,h.id) }}</option>}
          </select></label>
          <label>Avis<select #stage>@for(v of stages;track v){<option [selected]="$index===3">{{ v }}</option>}</select></label>
          <label>Nom du relecteur<input #by maxlength="80"></label>
          <label>Justification et analyses alternatives<textarea rows="4" #reason maxlength="1400"></textarea></label>
          <label>Référence indépendante HTTPS<input #ref maxlength="600" type="url"></label>
          <button [disabled]="engine.locked()" (click)="engine.decide(s,by.value,target.value,stage.value,reason.value,ref.value)">Enregistrer mon avis</button>
          <small>Identités locales non authentifiées. Pour déclarer une reproduction, demander une validation indépendante, refaire le calcul et consigner une référence. L’expertise exige ensuite un autre relecteur et une référence.</small>
        }@else{<p>Avis sur résultats disponibles après exécution.</p>}
        @for(d of s.decisions;track $index){<article class="rule"><b>{{ d.by }} · {{ d.stage }}</b>
          <small>{{ date(d.at) }} · {{ d.target }}</small><p>{{ d.text }}</p>
          @if(d.reference){<a [href]="d.reference" rel="noopener noreferrer" target="_blank">Référence déclarée ↗</a>}
        </article>}
        <a routerLink="/decouverte">Autres anomalies et séries temporelles →</a>
      </section>
      <div class="stack">
        <section class="panel stack">
          <p class="kicker">Rapport et reproductibilité</p><h2>{{ s.report?'Rapport enregistré':'Synthèse provisoire' }}</h2>
          @for(line of summary();track $index){<p>{{ line }}</p>}
          @if(s.report;as report){<a routerLink="/provenance" [queryParams]="{dossier:report.trace}">Dossier · {{ date(report.at) }} →</a>}
          <div class="row">
            <button class="primary" [disabled]="engine.locked()||!s.result" (click)="j.report(s)">Générer le rapport</button>
            <button (click)="j.export(s)">Exporter le dossier privé JSON</button>
            @if(s.report&&enabled){<a class="btn" routerLink="/federation" (click)="handoff.prepare(s.question,s.report.lines,s.project)">Préparer un résumé pour l’équipe →</a>}
          </div>
          <small>L’export complet inclut les données originales, les contributions et les références. Le partage distant nécessite une sélection et une confirmation dans la fédération.</small>
        </section>
        <section class="panel stack">
          <p class="kicker">Collaboration · atelier personnel</p><h2>Contributions</h2>
          <p>Ces profils déclaratifs servent à attribuer les travaux locaux. Les permissions distantes sont contrôlées par le serveur dans chaque espace.</p>
          <div class="pair">
            <label>Auteur<input #author maxlength="80" [value]="s.author"></label>
            <label>Profil<select #profile>@for(p of profiles;track p){<option [selected]="$index===1">{{ p }}</option>}</select></label>
            <label>Type<select #kind>@for(k of kinds;track k){<option>{{ k }}</option>}</select></label>
            <label>Cible ou responsable<input #subject maxlength="150" [value]="s.model.name"></label>
          </div>
          <label>Contribution<textarea #text maxlength="1500" rows="3"></textarea></label>
          <button [disabled]="engine.locked()" (click)="engine.annotate(s,author.value,profile.value,kind.value,subject.value,text.value)">Ajouter au dossier</button>
          <small>Observation en lecture seule. Les responsabilités sont attribuées par un administrateur ou un chercheur.</small>
          @for(note of s.notes;track $index){
            <article class="rule"><b>{{ note.kind }} · {{ note.subject }}</b><p>{{ note.text }}</p>
              <small>{{ note.by }} · {{ note.profile }} · {{ date(note.at) }}</small></article>
          }
          <a routerLink="/federation">Espaces institutionnels · {{ enabled?'configuration activée':'non configurés' }} →</a>
        </section>
      </div>
    </div>`
})
export class ReviewComponent{
  readonly study=input.required<Study>();readonly engine=inject(Investigation);readonly handoff=inject(ReportHandoff);
  readonly enabled=config.federation;readonly status=lastStage;readonly stages=stages;readonly profiles=profiles;readonly fmt=numberLabel;
  readonly kinds=['Commentaire','Annotation','Responsabilité','Révision','Désaccord'];
  readonly issues=computed(()=>discrepancies(this.study()));
  readonly summary=computed(()=>this.study().report?.lines??synthesis(this.study()));
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
}

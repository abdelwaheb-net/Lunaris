import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SurveyComponent } from '../deep-space/survey.component';
import { Contributions, galaxies, morphologies } from './contributions';

@Component({
  imports:[SurveyComponent,RouterLink],providers:[Contributions],
  template:`
    <main class="module stack">
      <header><p class="kicker">Contributions locales · recherche participative</p><h1>Citizen Science</h1></header>
      <div class="grid">
        <article class="panel"><h2>Galaxy Zoo</h2><p>Participer à la classification de galaxies sur Zooniverse.</p>
          <a href="https://www.zooniverse.org/projects/zookeeper/galaxy-zoo" rel="noopener" target="_blank">Projet externe ↗</a></article>
        <article class="panel"><h2>Planet Hunters TESS</h2><p>Examiner des courbes de lumière du satellite TESS.</p>
          <a href="https://science.nasa.gov/citizen-science/planet-hunters-tess/" rel="noopener" target="_blank">Projet référencé par la NASA ↗</a></article>
      </div>
      <div class="split">
        <article class="panel stack">
          <label>Champ à examiner<select #target (change)="db.ready('');db.selected.set(galaxies[+target.value]);form.reset()">
            @for(g of galaxies;track g.name;let i=$index){<option [value]="i" [selected]="g===db.selected()">{{ g.name }} · {{ g.alias }}</option>}
          </select></label>
          <app-survey [object]="db.selected()" (ready)="db.ready($event)"/>
          <small>Positions adaptées d’<a href="https://github.com/mattiaverga/OpenNGC" target="_blank" rel="noopener">OpenNGC, Mattia Verga</a>
            · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></small>
        </article>
        <article class="panel stack">
          <form #form class="stack" (submit)="$event.preventDefault();db.classify(label.value,note.value,alias.value)">
            <h2>Classification visuelle</h2>
            <p>Examinez la cible au centre du champ. Cherchez des bras, une bande de poussière ou une forme allongée. Signalez un champ ambigu.</p>
            <label>Aspect dominant<select required #label><option value="">Choisir</option>
              @for(m of choices;track m){<option>{{ m }}</option>}</select></label>
            <label>Pseudonyme facultatif<input maxlength="50" #alias></label>
            <label>Indices visibles et limites<textarea #note maxlength="1200" rows="4" required></textarea></label>
            <button class="primary" [disabled]="!db.image()">Enregistrer mon avis</button>
          </form>
          <small role="status">{{ db.status() }}</small>
          <h3>Résultats provisoires · même champ et même échelle</h3>
          @for(line of db.summary();track line.label){<div class="row between rule"><span>{{ line.label }}</span><b>{{ line.count }}</b></div>}
          <small>Comptage des avis locaux et importés, sans contrôle d’identité. Une convergence ne constitue pas une validation scientifique.</small>
        </article>
      </div>
      <section class="panel stack">
        <h2>Observation collaborative par échange de fichiers</h2>
        <p>Le JSON contient le pseudonyme, les commentaires, les dates et la source des images. L’import est temporaire.
          Aucun envoi aux projets externes. La validation par un responsable scientifique nécessite un serveur.</p>
        <div class="row"><button [disabled]="!db.local().length" (click)="db.download()">Exporter mes avis</button>
          <label>Comparer un export Lunaris<input type="file" accept=".json" #file (change)="db.compare(file.files?.item(0));file.value=''"></label>
          @if(db.partner().length){<button (click)="db.partner.set([])">Retirer les avis externes</button>}</div>
        @for(entry of db.local();track entry.id){
          <div class="rule"><span class="tag">Non vérifié</span> {{ stamp(entry.submitted) }} · {{ entry.author }} · {{ entry.target }} · {{ entry.label }}
            <p>{{ entry.note }}</p><a [href]="entry.image" target="_blank" rel="noopener">Champ d’origine ↗</a></div>
        } @empty {<small>Aucune contribution locale.</small>}
        <a routerLink="/communaute">Ouvrir le carnet d’observation →</a>
      </section>
    </main>`,
  styles:[`article{align-content:start}`]
})
export class CitizenComponent{
  readonly db=inject(Contributions);
  readonly galaxies=galaxies;
  readonly choices=morphologies;
  stamp(t:number){return new Date(t).toISOString();}
}

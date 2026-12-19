import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MoonDiscComponent } from '../../shared/moon-disc.component';
import { AcademyService, lessons } from './academy.service';

@Component({
  imports: [MoonDiscComponent, RouterLink], providers: [AcademyService],
  template: `
    <main class="module stack">
      @let lesson = course.lesson();
      <div class="row between">
        <div><p class="kicker">Apprendre par l’expérience</p><h1>Académie scientifique</h1></div>
        <label>{{ course.completed().length }} / {{ lessons.length }} leçons validées
          <progress [max]="lessons.length" [value]="course.completed().length"></progress>
        </label>
      </div>
      @if (!course.saved()) {<p role="status">Stockage indisponible. La progression restera temporaire.</p>}
      <section class="panel stack">
        <div class="row"><b>Mon parcours</b>
          @for(group of course.levels;track group.level){
            <button [attr.aria-pressed]="course.level()===group.level" (click)="course.learn(group.level)">{{ group.level }}</button>
          }
        </div>
        @if(course.recommendation();as rec){
          <button (click)="course.select(rec)">Prochaine leçon conseillée · {{ rec.title }} →</button>
        } @else {<p>Toutes les leçons sont validées.</p>}
      </section>
      <div class="curriculum">
        <aside class="panel">
          @for (part of course.levels;track part.level) {
            <h3 class="kicker">{{ part.level }} · {{ course.progress(part.lessons) }} / {{ part.lessons.length }}</h3>
            @for (item of part.lessons;track item.id) {
              <button [attr.aria-pressed]="lesson===item" (click)="course.select(item)">
                {{ course.completed().includes(item.id) ? '✓ ' : '' }}{{ item.title }}
              </button>
            }
          }
        </aside>
        <article class="panel stack">
          <div><span class="tag">{{ lesson.level }}</span><h2>{{ lesson.title }}</h2><p>{{ lesson.explanation }}</p></div>
          <div class="lab">
            @switch (lesson.topic) {
              @case ('atelier') {
                @if(lesson.id==='ai-audit'){
                  <p>Pour chaque réponse, relevez la mesure initiale, le modèle, les incertitudes et la décision du relecteur.</p>
                  <a routerLink="/ecosysteme">Retrouver les dépendances →</a>
                }@else{
                  @let lab = exercise();
                  <label>{{ lab.label }} · {{ lab.value }}
                    <input #factor type="range" min="0" max="100" [value]="slider()" (input)="slider.set(+factor.value)">
                  </label>
                  <p aria-live="polite">{{ lab.result }}</p>
                }
                @if(lesson.source;as ref){<a [href]="ref" target="_blank" rel="noopener noreferrer">Source et approfondissement ↗</a>}
              }
              @case ('transit') {
                <svg viewBox="0 0 420 180" role="img" aria-label="Disque stellaire uniforme partiellement masqué">
                  <circle cx="110" cy="90" r="76" fill="#ffcf84"/><circle cx="110" cy="90" [attr.r]="ratio()*0.76" fill="#131a35"/>
                  <text x="224" y="75">Perte de flux</text>
                  <text x="224" y="111" style="font-size:26px;fill:#78e5ed">{{ (ratio()*ratio()/100).toFixed(2) }} %</text>
                </svg>
                <label>Rayon relatif · {{ ratio() }} %<input #ratioInput type="range" min="1" max="35" [value]="ratio()" (input)="ratio.set(+ratioInput.value)"></label>
              }
              @case ('phase') {
                <div class="phase">
                  <svg viewBox="0 0 320 212" role="img" aria-label="Vue de dessus de l’orbite lunaire">
                    <circle cx="6" cy="106" r="42" fill="#ffc468"/>
                    @for (y of [52,106,160]; track y) {
                      <path [attr.transform]="'translate(52 '+y+')'" d="M0 0H46m-5 -4 5 4-5 4" stroke="#ffce8a" fill="none"/>
                    }
                    <circle cx="200" cy="106" r="84" class="orbit"/>
                    <circle cx="200" cy="106" r="20" fill="#669fff"/>
                    <text x="200" y="144" text-anchor="middle">Terre</text>
                    <g [attr.transform]="moon()">
                      <circle r="12" fill="#36476d"/><path d="M0 -12A12 12 0 0 0 0 12Z" fill="#edeeee"/>
                    </g>
                  </svg>
                  <div><app-moon-disc [phase]="angle()/360" [fraction]="light()"/>
                    <small>Vue terrestre · {{ (light()*100).toFixed(0) }} %</small></div>
                </div>
                <label>Angle orbital depuis la nouvelle lune · {{ angle() }}°
                  <input type="range" min="0" max="360" #a [value]="angle()" (input)="angle.set(+a.value)"/>
                </label>
              }
              @case ('horizon') {
                <svg viewBox="0 0 360 220" role="img" aria-label="Angle d’un astre par rapport à l’horizon">
                  <path d="M0 148H360V220H0Z" fill="#182845"/><path d="M48 148V20M48 148H350" class="orbit"/>
                  <text x="54" y="20">Zénith</text><text x="266" y="139">Horizon</text>
                  <g [attr.transform]="'translate(48 148) rotate('+(-height())+')'">
                    <path d="M0 0H119" stroke="#86b9ff"/><circle cx="119" r="9" fill="#ffce8a"/>
                  </g>
                  <circle cx="48" cy="148" r="5" fill="white"/>
                </svg>
                <label>Hauteur · {{ height() }}° {{ lesson.id==='twilight' ? band() : '' }}
                  <input type="range" min="-24" max="90" #h [value]="height()" (input)="height.set(+h.value)"/>
                </label>
              }
              @case ('orbit') {
                <svg viewBox="-180 -110 360 220" role="img" aria-label="Orbite circulaire autour du Soleil">
                  <circle r="16" class="orbit"/><circle [attr.r]="radius()*16" class="orbit"/>
                  <circle r="6" fill="#ffb953"/>
                  <circle [attr.transform]="'rotate('+(-years()*360)+')'" cx="16" r="3" fill="#689df5"/>
                  <circle [attr.transform]="'rotate('+(-years()*360/period())+')'" [attr.cx]="radius()*16" r="4" fill="#cfadff"/>
                </svg>
                <p>Référence bleue à 1 ua · Corps violet à {{ radius() }} ua</p>
                <p class="mono">Période ≈ {{ period().toFixed(2) }} ans · {{ (360/period()).toFixed(1) }}°/an</p>
                <label>Rayon en ua<input #r type="range" min="0.5" max="6" step="0.1" [value]="radius()" (input)="radius.set(+r.value)"/></label>
                <label>Temps écoulé · {{ years() }} ans<input #t type="range" min="0" max="16" step="0.01" [value]="years()" (input)="years.set(+t.value)"/></label>
              }
            }
            @if(lesson.topic!=='atelier'){<small>Simulation pédagogique · dimensions des astres hors échelle</small>}
          </div>
          <p>{{ lesson.experiment }} <a [routerLink]="lesson.link">Explorer dans Lunaris →</a></p>
          <div class="rule"><p class="kicker">Quiz</p><h3>{{ lesson.question }}</h3>
            <div class="row">
              @for (answer of lesson.choices;track answer) {
                <button [attr.aria-pressed]="course.choice()===$index" (click)="course.answer($index)">{{ answer }}</button>
              }
            </div>
            <div role="status">
              @if (course.choice()!==null) {
                @if (course.correct()) {
                  <p class="ok">Bien vu. {{ lesson.reason }}</p>
                  @if (next();as following) {<button (click)="course.select(following)">Leçon suivante →</button>}
                } @else {<p class="warm">Essayez à nouveau en déplaçant le curseur.</p>}
              }
            </div>
          </div>
        </article>
      </div>
      <div class="row"><a routerLink="/modeles">Bibliothèque des modèles</a><a routerLink="/ecosysteme">Sources et relations</a><a routerLink="/depots">Déposer un projet pratique</a></div>
      <article class="panel stack"><h2>Défis personnels · {{ course.achieved().length }} / {{ course.challenges.length }}</h2>
        @for(c of course.challenges;track c){<label class="row">
          <input type="checkbox" [checked]="course.achieved().includes(c)" (change)="course.challenge(c)">{{ c }}</label>}
        <div class="row"><a routerLink="/communaute">Carnet →</a><a routerLink="/projets">Projets →</a></div>
      </article>
      <details class="panel"><summary>Bibliothèque et glossaire astronomique</summary>
        <div class="row"><a routerLink="/connaissances">Graphe →</a><a routerLink="/chronologie">Frise cosmique →</a>
          <a href="https://science.nasa.gov/citizen-science/exoplanet-watch/exoplanet-watch-glossary/" target="_blank" rel="noopener">NASA · Exoplanet Watch ↗</a></div>
        @for (word of glossary;track word[0]) {<p class="rule"><strong>{{ word[0] }}</strong> · {{ word[1] }}</p>}
      </details>
    </main>`,
  styles: [`
    .curriculum{display:grid;grid-template-columns:minmax(220px,1fr) minmax(0,3fr);align-items:start;gap:18px}
    aside button{width:100%;margin:5px 0;text-align:left}aside h3:not(:first-child),h2,[role=status] p{margin-top:18px}
    .lab{background:radial-gradient(ellipse at center,#152653,#070f26 83%);padding:18px;border-radius:15px}
    .phase{display:grid;grid-template-columns:2.5fr 1fr;align-items:center;text-align:center}
    svg{width:100%;max-height:280px;fill:var(--muted);font-size:12px}
    .orbit{stroke:#7285b2;fill:none;stroke-dasharray:3 3}
    app-moon-disc{max-width:120px;margin:auto}summary{cursor:pointer}progress{accent-color:#6bdac1}
    @media(max-width:830px){.curriculum{grid-template-columns:minmax(0,1fr)}aside button{width:auto;margin:3px}}
  `]
})
export class AcademyComponent {
  readonly course = inject(AcademyService);
  readonly lessons = lessons;
  readonly next = computed(() => lessons[lessons.indexOf(this.course.lesson()) + 1]);
  readonly slider=signal(50);
  readonly exercise=computed(()=>{
    const f=this.slider()/100;
    switch(this.course.lesson().id){
      case 'radiation':return {label:'T / T initiale',value:(1+f).toFixed(2),result:'L / L initiale = '+((1+f)**4).toFixed(3)};
      case 'redshift':return {label:'Décalage z',value:f.toFixed(2),result:'Longueur reçue · '+(500*(1+f)).toFixed(1)+' nm'};
      case 'albedo':return {label:'Albédo',value:f.toFixed(2),result:'Flux absorbé · '+(340*(1-f)).toFixed(1)+' W/m²'};
      case 'residual':return {label:'Résidus (K)',value:'−2, 2, '+(10*f).toFixed(1),result:'RMSE · '+Math.sqrt((8+(10*f)**2)/3).toFixed(3)+' K'};
      default:return {label:'Pas relatif',value:(.1+.9*f).toFixed(3),result:'Erreur relative à la référence · '+(100*(.1+.9*f)**2).toFixed(2)+' %'};
    }
  });
  readonly angle = signal(90);
  readonly ratio=signal(10);
  readonly light = computed(() => (1-Math.cos(this.angle()*Math.PI/180))/2);
  readonly moon = computed(() => {
    const a = this.angle()*Math.PI/180;
    return 'translate('+(200-84*Math.cos(a))+' '+(106+84*Math.sin(a))+')';
  });
  readonly height = signal(30);
  readonly band = computed(() => this.height() >= 0 ? '· au-dessus ou sur l’horizon' :
    this.height() > -6 ? '· civil' : this.height() > -12 ? '· nautique' : this.height() > -18 ? '· astronomique' : '· nuit astronomique');
  readonly radius = signal(4);
  readonly years = signal(1);
  readonly period = computed(() => this.radius()**1.5);
  readonly glossary = [
    ['Transit','Passage d’un corps devant un autre depuis le point de vue de l’observateur.'],
    ['MAD','Médiane des écarts absolus à la médiane, utilisée pour décrire la dispersion.'],
    ['Azimut','Angle horizontal mesuré depuis le nord vers l’est.'],
    ['Demi-grand axe','Moitié de la plus grande largeur d’une ellipse.'],
    ['Écliptique','Grand cercle tracé par le mouvement annuel apparent du Soleil dans le ciel.'],
    ['Nœud','Intersection d’une orbite avec un plan de référence.'],
    ['Période','Durée d’une révolution complète dans le référentiel choisi.'],
    ['Syzygie','Alignement de trois corps célestes.'],
    ['Unité astronomique (ua)','Unité de longueur proche de la distance moyenne Terre–Soleil.'],
    ['Zénith','Point du ciel situé à la verticale de l’observateur.']
  ];
}

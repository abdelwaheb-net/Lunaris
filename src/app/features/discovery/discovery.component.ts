import { CandidatesComponent } from './candidates.component';
import { Candidates } from './candidates';
import { Component, inject, signal } from '@angular/core';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { DiscoveryEngine, DiscoveryReportGenerator, Report } from './analysis';
import { SeriesComponent } from './series.component';
import { ArchiveComponent } from '../../shared/archive.component';
import { DocumentInput } from '../../core/workspace';

@Component({
  imports:[CandidatesComponent,SeriesComponent,ArchiveComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Analyse exploratoire · traitement dans cet onglet</p><h1>Détection de candidats</h1></header>
      <div class="split">
        <article class="panel stack">
          <h2>Courbe de lumière</h2>
          <label>CSV UTF-8 · 2 Mio et 20 000 mesures maximum<input type="file" accept=".csv,text/csv" #file [disabled]="busy()"
            (change)="read(file.files?.item(0));file.value=''"></label>
          <small>En-tête time,flux ou time,flux,sigma. Temps ISO 8601 UTC terminé par Z, flux relatif positif ≤ 10¹²,
            incertitude positive dans la même unité. Point décimal. Une ligne par mesure.</small>
        </article>
        <article class="panel stack">
          <h2>Activité géomagnétique</h2>
          <div class="row"><button (click)="weather.refreshKp(true)" [disabled]="weather.kp.status()==='loading'">Actualiser Kp</button>
            <button (click)="useKp()" [disabled]="!weather.kp.data()?.length||busy()">Analyser Kp</button></div>
          <small>NOAA SWPC · {{ weather.kp.data()?.length??0 }} points · indice discret. Le classement est indicatif.
            @if(weather.kp.status()==='error'){Flux indisponible.}</small>
        </article>
      </div>
      @if(problem()){<p class="error" role="alert">{{ problem() }}</p>}
      <app-candidates/>
      @if(result();as r){
        <article class="panel stack">
          <div class="row between"><h2>{{ r.input.source }}</h2><button (click)="reference.set(r)">Conserver comme référence</button></div>
          <small>Réception locale · {{ stamp(r.input.retrieved) }} · calcul · {{ stamp(r.trace.instant) }}</small>
          <div class="row">@for(line of r.findings;track line){<span class="tag">{{ line }}</span>}</div>
          <p>Moyenne {{ r.stats.mean.toPrecision(5) }} · écart-type échantillon {{ r.stats.std.toPrecision(4) }} {{ r.input.unit }} ·
            {{ r.input.rejected }} rejets · {{ r.input.duplicates }} doublons ignorés (première mesure retenue) ·
            {{ r.input.outOfOrder }} inversions corrigées · {{ r.stats.gaps }} interruptions supérieures à trois pas médians.</p>
          <app-series [report]="r"/>
          <p>{{ r.trace.method }} · <a href="https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm" target="_blank" rel="noopener">NIST ↗</a></p>
          <small>{{ r.trace.precision }}. {{ r.trace.uncertainty }} Les séries courtes et irrégulières limitent la portée de ce tri.</small>
          @if(reference();as ref){
            <div class="rule"><b>Référence · {{ ref.input.source }} · {{ stamp(ref.trace.instant) }}</b>
              @if(ref.input.unit===r.input.unit){
                <p>Différence des médianes · {{ (r.stats.mid-ref.stats.mid).toPrecision(5) }} {{ r.input.unit }}.
                  Comparaison descriptive sans alignement. Vérifiez que les étalonnages sont comparables.</p>
              } @else {<p>Unités différentes, comparaison désactivée.</p>}
              <button (click)="reference.set(null)">Retirer la référence</button>
            </div>
          }
          @for(h of r.suggestions;track h){<p class="warm">Piste · {{ h }}</p>}
          <label>Hypothèse de travail<textarea [value]="hypothesis()" #note (input)="hypothesis.set(note.value)" maxlength="2000"></textarea></label>
          <button class="primary" (click)="reports.download(r,reference(),hypothesis())">Exporter le rapport et les entrées JSON</button>
          <app-archive [capture]="capture"/>
          <small>Le rapport, la référence et la note restent en mémoire jusqu’au rechargement de l’application. Le résumé est accessible à l’assistant local.</small>
          <button [disabled]="busy()" (click)="reports.clear();problem.set('')">Fermer l’analyse et sa référence</button>
          <small>Les dossiers et candidats restent disponibles dans cet onglet jusqu’au rechargement, dans la limite de l’historique.</small>
        </article>
      }
    </main>`
})
export class DiscoveryComponent{
  private readonly engine=inject(DiscoveryEngine);
  readonly reports=inject(DiscoveryReportGenerator);
  readonly weather=inject(SpaceWeatherService);
  readonly result=this.reports.current;
  readonly reference=this.reports.reference;
  readonly problem=signal('');
  readonly busy=signal(false);
  readonly hypothesis=this.reports.hypothesis;
  readonly capture=():DocumentInput=>{
    const r=this.result()!;
    return {title:r.input.source,kind:'Analyse',summary:r.findings.join(' '),method:r.trace.method,limits:r.trace.uncertainty,
      citations:[{name:'NIST · Z modifié',url:'https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm'}],
      data:{report:r,reference:this.reference(),hypothesis:this.hypothesis()}};
  };
  constructor(){this.weather.refreshKp();}
  stamp(t:number){return new Date(t).toISOString();}
  private readonly candidates=inject(Candidates);
  private commit(report:Report,raw?:string){
    this.candidates.index(report,raw);
    this.reports.publishLocal(report);this.problem.set('');
  }
  async read(file?:File|null){
    if(!file||this.busy())return;
    this.busy.set(true);
    try{
      if(file.size>2*1024*1024)throw new Error('Le fichier dépasse 2 Mio.');
      const text=await file.text();
      this.commit(this.engine.analyze(this.engine.quality.parse(text,file.name)),text);
    }catch(e){this.problem.set((e instanceof Error?e.message:'Fichier illisible.')+' Le dernier rapport réussi reste affiché.');}
    finally{this.busy.set(false);}
  }
  useKp(){
    try{
      this.commit(this.engine.analyze(this.engine.quality.kp(this.weather.kp.data()??[],this.weather.kp.fetched())));
    }catch{this.problem.set('Échantillon Kp insuffisant.');}
  }
}

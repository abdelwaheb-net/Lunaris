import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchiveComponent } from '../../shared/archive.component';
import { SeriesLab, domains } from './series';
import { MeasurementPlotComponent } from './plot.component';
import { eventURL, strainURL } from './gwosc';

@Component({
  selector:'app-lab',imports:[ArchiveComponent,MeasurementPlotComponent,RouterLink],providers:[SeriesLab],
  template:`
  <main class="module stack">
    <header><p class="kicker">Analyse locale · reproductibilité</p><h1>{{ signals()?'Cosmic Signal Intelligence':'AstroData Laboratory' }}</h1>
      <div class="row"><a class="btn" routerLink="/decouverte">Courbes de lumière UTC et Kp →</a>
        <a class="btn" routerLink="/imagerie">Images et FITS 2D →</a>
        <a class="btn" [routerLink]="signals()?'/donnees':'/signaux'">{{ signals()?'Spectres':'Signaux temporels' }} →</a></div></header>
    <section class="panel stack">
      <div class="grid">
        @if(signals()){
          <label>Domaine pour le prochain import<select #kind (change)="domain.set(kind.value)">@for(name of domains;track name){<option>{{ name }}</option>}</select></label>
        }
        <label>Unité des ordonnées<input #unit maxlength="32" placeholder="Indiquer l’unité mesurée"></label>
        <label>Fichier local<input type="file" #file [disabled]="lab.busy()" accept=".csv,.fits,.fit,.fts,.gz,.txt"
          (change)="lab.read(file.files?.[0],signals()?domain():'',unit.value);file.value=''"></label>
      </div>
      <small>CSV UTF-8 · {{ signals()?'seconds,value':'wavelength_nm,flux' }} · point décimal, 3 Mio. FITS primaire 1D · 40 Mio.
        Jusqu’à 20 000 points. Les axes FITS non linéaires ou incomplets restent en pixels et sont refusés pour le temps.</small>
      @if(signals()&&domain()===domains[4]){
        <p><a [href]="eventURL" target="_blank" rel="noopener">GWOSC · GW150914 ↗</a> · importer la série
          <a [href]="strainURL" target="_blank" rel="noopener">Hanford 32 s à 4 096 Hz ↗</a> ou son équivalent Livingston, au format texte V2, brut ou gzip.
          Seules les quatre secondes centrales sont extraites, sans blanchiment ni filtrage adapté.</p>
      }
      <small role="status">{{ lab.busy()?'Lecture en cours…':lab.message() }}</small>
    </section>
    @if(lab.source();as s){
      <article class="panel stack">
        <div class="row between"><div><p class="kicker">{{ s.domain||'Spectre' }} · {{ date(s.readAt) }}</p><h2>{{ s.source }}</h2></div>
          <button (click)="lab.reference.set(s)">Conserver comme référence</button></div>
        <details><summary>{{ s.rows.length }} points · {{ s.rejected }} rejets · métadonnées et empreinte</summary>
          <p class="digest">SHA-256 · {{ s.sha256 }}</p>
          @for(item of entries(s.meta);track item[0]){<div class="rule row between"><b>{{ item[0] }}</b><small>{{ item[1] }}</small></div>}
        </details>
        @if(lab.reference();as other){<div class="row">Référence · {{ other.source }}<button (click)="lab.reference.set(null)">Retirer</button></div>}
        <div class="grid">
          <label>De ({{ s.axis }})<input type="number" step="any" #a [value]="lab.from()" (change)="lab.from.set(a.valueAsNumber)"></label>
          <label>À ({{ s.axis }})<input type="number" step="any" #b [value]="lab.to()" (change)="lab.to.set(b.valueAsNumber)"></label>
          <label>Seuil |Z modifié|<input type="number" min="1" max="20" step="0.1" #z [value]="lab.threshold()" (change)="lab.threshold.set(z.valueAsNumber)"></label>
          @if(signals()){<label>Période hypothétique en s · 0 désactive<input type="number" min="0" step="any" #p [value]="lab.period()" (change)="lab.period.set(p.valueAsNumber)"></label>}
        </div>
        @if(lab.result();as r){
          <div class="row"><span class="tag">{{ r.count }} points · {{ s.unit }}</span><span class="tag">Médiane {{ r.stats.mid.toPrecision(5) }}</span>
            <span class="tag">MAD {{ r.stats.mad.toPrecision(4) }}</span><span class="tag">Écart-type {{ r.stats.std.toPrecision(4) }}</span></div>
          <app-measurement-plot/>
          @if(lab.reference()){<p>Écart des médianes · {{ r.delta?.toPrecision(5)??'indisponible, vérifier unités, domaine et chevauchement' }}. Vérifier l’origine et l’étalonnage des deux axes.</p>}
          <p>{{ r.method }} · {{ date(r.created) }}</p>
          @if(r.stats.mad){<h3>{{ r.events.length }} candidats à examiner · dix premiers</h3>}
          @else {<p class="warm">MAD nulle. Classement indéterminé.</p>}
          @for(e of r.events.slice(0,10);track e.time){
            <div class="rule row between"><b>{{ e.time }} {{ s.axis }}</b><span>{{ e.value.toPrecision(6) }} {{ s.unit }}</span><span>Z {{ e.z.toFixed(2) }}</span></div>
          }
          <p>{{ r.suggestion }}</p><small>{{ r.limits }} Le repliement utilise la période saisie et la première mesure retenue comme origine.</small>
          <label>Hypothèse à examiner<textarea maxlength="1500" #n [value]="lab.note()" (input)="lab.note.set(n.value)"></textarea></label>
          <div class="row"><button (click)="lab.export()">Exporter l’analyse JSON</button>
            <button (click)="lab.summarize()">Transmettre le résumé à l’agent local</button><app-archive [capture]="lab.capture"/></div>
        } @else {<p class="warm">Retenez au moins cinq points, une plage valide, un seuil entre 1 et 20 et une période positive ou nulle.</p>}
      </article>
    }
  </main>`,
  styles:[`.digest{overflow-wrap:anywhere}`]
})
export class LabComponent{
  readonly signals=input(false);
  readonly domain=signal(domains[0]);
  readonly domains=domains;
  readonly lab=inject(SeriesLab);
  readonly eventURL=eventURL;
  readonly strainURL=strainURL;
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  entries(meta:Record<string,string>){return Object.entries(meta);}
}
@Component({imports:[LabComponent],template:`<app-lab [signals]="true"/>`})
export class SignalsComponent{}

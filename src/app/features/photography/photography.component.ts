import { RouterLink } from '@angular/router';
import { Component, inject } from '@angular/core';
import { PhotographyService } from './photography.service';
import { ObservationPlanner } from '../../core/observation-planner.service';
import { ImageAnalysisComponent } from './image-analysis.component';
import { FramingComponent } from './framing.component';

@Component({
  imports:[RouterLink,ImageAnalysisComponent,FramingComponent],
  template:`
    <main class="module stack">
      <div><p class="kicker">{{ time.place().city }} · Préparer la séance</p><h1>Photographie du ciel</h1><a class="btn" routerLink="/hilal/camera">Hilal Camera ↗</a></div>
      <div class="row">
        <button [attr.aria-pressed]="!photo.target()" (click)="photo.target.set(null)">Champ étoilé</button>
        @for (target of photo.conditions.targets();track target.id){
          <button [attr.aria-pressed]="photo.target()===target.id" (click)="photo.target.set(target.id);planner.target.set(target.id)">{{ target.name }}</button>
        }
      </div>
      <div class="split">
        <div class="panel">
          <p class="kicker">Prochains créneaux · nuit du {{ time.format(photo.conditions.evening(),'date') }}</p>
          @if (photo.subject();as subject) {
            <h2>{{ subject.name }}</h2>
            @for (w of subject.windows;track w.start) {
              <div class="rule"><b>{{ time.format(w.start,'stamp') }} – {{ time.format(w.end) }}</b>
                <p>Maximum de la fenêtre à {{ time.format(w.best) }} · hauteur {{ w.altitude.toFixed(1) }}° · azimut {{ w.azimuth.toFixed(1) }}°</p>
              </div>
            } @empty {<p>Pas de créneau restant avec vos seuils.</p>}
            <small>Hauteur ≥ {{ prefs.value().minAltitude }}°, Soleil ≤ {{ prefs.value().darkness }}°.</small>
          } @else {
            <h2>Nuit astronomique sans Lune</h2>
            @for (w of photo.darkWindows();track w.start) {
              <div class="metric">{{ time.format(w.start) }} – {{ time.format(w.end) }}</div>
              <p>{{ time.format(w.start,'date') }}</p>
            } @empty {<p>Pas de fenêtre restante avec Soleil sous −18° et Lune couchée.</p>}
          }
          <p>Pas de 10 minutes, sans prévision de turbulence ni de couverture nuageuse.</p>
          <p class="rule">Maintenant · {{ photo.conditions.label() }}<br>
            {{ photo.lunar.phaseName(photo.core.sky().phase) }} à {{ photo.core.sky().moon.altitude.toFixed(1) }}° · {{ (photo.core.sky().illumination*100).toFixed(1) }} % éclairée</p>
        </div>
        <article class="panel stack">
          <h2>Mon matériel</h2>
          @for (field of fields; track field.key) {
            <label>{{ field.label }}
              <input #value type="number" required step="any" [min]="field.min" [max]="field.max" [value]="prefs.value()[field.key]"
                (change)="change(field.key,value)"/>
            </label>
          }
          @if (!photo.target()) {
            <b class="metric">{{ photo.exposure().toFixed(2) }} s</b>
            <small>Repère approximatif sur trépied fixe · règle des 500 divisée par la focale équivalente. Raccourcissez la pose si les étoiles filent. Essayez f/{{ prefs.value().aperture }} et ajustez la sensibilité à l’histogramme.</small>
          } @else {
            <p>Privilégiez une série de poses courtes ou une vidéo, la mise au point manuelle et l’empilement des vues les plus nettes. Évitez de saturer les zones claires.</p>
          }
        </article>
      </div>
      @if(photo.target();as target){<app-framing [target]="target"/>}
      <app-image-analysis/>
    </main>`
})
export class PhotographyComponent {
  readonly planner=inject(ObservationPlanner);
  readonly photo=inject(PhotographyService);
  readonly prefs=this.photo.prefs;
  readonly time=this.photo.core.time;
  readonly fields=[
    {key:'focal',label:'Focale réelle · mm',min:1,max:20000},
    {key:'crop',label:'Facteur de recadrage',min:.1,max:10},
    {key:'aperture',label:'Ouverture · f/',min:.5,max:64}
  ] as const;
  change(key:'focal'|'crop'|'aperture',input:HTMLInputElement){
    if(input.reportValidity())this.prefs.patch({[key]:input.valueAsNumber});
    else input.value=String(this.prefs.value()[key]);
  }
}

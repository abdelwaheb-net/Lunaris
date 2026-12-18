import { Component, computed, input, output, signal } from '@angular/core';
import { SkyObject } from './objects';
import { surveyImage } from './catalog';

@Component({
  selector:'app-survey',
  template:`
    @for(url of [image()];track url+attempt()){
      <figure>
        <img [src]="url" [alt]="'Champ optique de '+object().name" referrerpolicy="no-referrer" loading="lazy"
          (load)="loaded.set(url);error.set('');ready.emit(url)" (error)="error.set(url);ready.emit('')">
        <figcaption>{{ object().name }} · {{ field() }}°</figcaption>
      </figure>
      @if(error()===url){<p>Champ indisponible auprès du CDS. <button (click)="retry()">Réessayer</button></p>}
      @else if(loaded()!==url){<p>Chargement du relevé optique…</p>}
    }
    <div class="row"><small>Champ</small>@for(value of [0.1,0.5,1,3];track value){
      <button [attr.aria-pressed]="field()===value" (click)="choose(value)">{{ value }}°</button>
    }</div>
    <small><a [href]="image()" target="_blank" rel="noopener">DSS2 couleur ↗</a> · STScI / CDS, CNRS / Unistra · HiPS2FITS.
      Plaques d’époques différentes. Le champ ne garantit pas une détection de la cible.</small>`,
  styles:[`figure{position:relative;margin:0 0 12px}img{display:block;width:100%;aspect-ratio:1;object-fit:contain;border-radius:16px;background:#05091a}figcaption{position:absolute;bottom:12px;left:12px;background:#06091acf;padding:.4rem .75rem;border-radius:10px}`]
})
export class SurveyComponent{
  readonly object=input.required<SkyObject>();
  readonly field=signal(.5);
  readonly attempt=signal(0);
  readonly loaded=signal('');
  readonly error=signal('');
  readonly ready=output<string>();
  readonly image=computed(()=>surveyImage(this.object(),this.field()));
  choose(value:number){
    if(value===this.field())return;
    this.field.set(value);this.ready.emit('');
  }
  retry(){this.error.set('');this.attempt.update(n=>n+1);}
}

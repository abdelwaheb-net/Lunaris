import { Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchiveComponent } from '../../shared/archive.component';
import { ImageStudio } from './studio';

@Component({
  imports:[RouterLink,ArchiveComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">AstroImage Intelligence · traitement local</p><h1>Atelier d’imagerie</h1>
        <p>Les images et l’historique de traitement restent dans cet onglet. Archivez votre résultat avant de modifier la sélection ou de relancer le calcul.</p>
        <a routerLink="/photo">Préparer une prise de vue et examiner l’histogramme →</a></header>
      <article class="panel stack">
        <label>Importer des images<input type="file" #file multiple accept=".fits,.fit,.fts,image/jpeg,image/webp,image/png"
          [disabled]="studio.busy()" (change)="read(file)"></label>
        <small>FITS primaire 2D non compressé ≤ 40 Mio. JPEG, WebP, PNG ≤ 16 Mio convertis en luma 8 bits. 4 194 304 pixels par image. 12 images maximum.</small>
        @for(f of studio.frames();track f.id){
          <div class="rule row between">
            <details><summary>{{ f.file.name }} · {{ f.width }} × {{ f.height }} px</summary>
              <small>SHA-256 · {{ f.digest }}</small>
              @for(k of entries(f.meta);track k[0]){<p>{{ k[0] }} · {{ k[1] }}</p>}
            </details>
            <div class="row"><select #role aria-label="Rôle de l’image" [disabled]="studio.busy()" (change)="studio.role(f.id,role.value)">
              @for(r of studio.roles;track r){<option [selected]="f.role===r">{{ r }}</option>}</select>
              <button [disabled]="studio.busy()" (click)="studio.remove(f.id)">Retirer</button></div>
          </div>
        }
        @if(studio.frames().length){
          <div class="row">
            <label>Seuil de détection<input #z type="number" min="2" max="30" step="0.5" [value]="studio.threshold()" (input)="studio.threshold.set(z.valueAsNumber)"></label>
            <label class="row"><input #median type="checkbox" [checked]="studio.recipeMedian()" (change)="studio.recipeMedian.set(median.checked)">Filtre médian 3 × 3</label>
          </div>
          @if(studio.frames().length>1){
            <label class="row"><input #registered type="checkbox" [checked]="studio.registered()" (change)="studio.registered.set(registered.checked)">
              Les cibles sont recalées, les unités et poses compatibles et la plage uniforme déjà normalisée si fournie.</label>
          }
          <div class="row"><button class="primary" [disabled]="studio.busy()" (click)="studio.run()">Traiter la sélection</button>
            @if(studio.busy()){<span role="status">Lecture ou traitement…</span><button (click)="studio.cancel()">Interrompre le calcul</button>}</div>
        }
        @if(studio.error()){<p class="error" role="alert">{{ studio.error() }}</p>}
      </article>
      <div class="split" [hidden]="!studio.current()">
        <article class="panel stack">
          <div class="preview">
            <canvas #canvas (click)="select($event)" aria-label="Aperçu monochrome du traitement"></canvas>
            @if(studio.current();as run){
              @for(p of run.result.peaks;track $index){
                <i [style.left.%]="(p.x+0.5)*100/run.recipe.width" [style.top.%]="(p.y+0.5)*100/run.recipe.height"></i>
              }
            }
          </div>
          @if(studio.current();as run){
            <small>{{ date(run.at) }} · {{ run.result.missing }} pixels sans valeur · {{ run.recipe.median?'médiane 3 × 3':'sans lissage' }} · seuil {{ run.recipe.threshold }}</small>
            <div class="grid">
              <label>Noir<input #black type="number" step="any" [value]="studio.low()"></label>
              <label>Blanc<input #white type="number" step="any" [value]="studio.high()"></label>
              <button (click)="studio.stretch(black.valueAsNumber,white.valueAsNumber)">Ajuster l’aperçu</button>
            </div>
            <small>Étirement linéaire de visualisation. Origine (0, 0) en haut à gauche, ordre des lignes du fichier conservé.</small>
            <div class="row"><button (click)="png()">Aperçu PNG</button><button (click)="studio.export()">Rapport JSON</button></div>
            <app-archive [capture]="studio.capture"/>
          }
        </article>
        @if(studio.current();as run){
          <aside class="panel stack">
            <h2>Maxima candidats</h2>
            <small>Moyenne des cibles après calibration éventuelle. Fond médian échantillonné {{ run.result.background.toPrecision(5) }} · bruit robuste {{ run.result.noise.toPrecision(4) }}.
              Maxima stricts sur 3 × 3 pixels au-dessus du fond + seuil × 1,4826 MAD. Aucune identification confirmée.</small>
            @if(run.result.noise){
              <p>{{ run.result.peakCount }} candidats · 60 plus intenses au maximum</p>
              <div class="row peaks">@for(p of run.result.peaks;track $index){
                <button (click)="studio.chosen.set(p)">{{ p.x }}, {{ p.y }}</button>
              }</div>
            } @else {<p class="warm">Dispersion nulle. Détection désactivée.</p>}
            <small>Cliquez sur l’image ou choisissez un maximum pour l’annoter.</small>
            @if(studio.chosen();as p){
              <b>Pixel {{ p.x }}, {{ p.y }} · {{ p.value.toPrecision(6) }}</b>
              @if(studio.comparison();as c){
                <p>Projection TAN · AD {{ c.sky.ra.toFixed(5) }}° · Déc {{ c.sky.dec.toFixed(5) }}°.
                  Voisin du catalogue local · {{ c.nearest.name }} à {{ c.nearest.arcmin.toFixed(3) }}′. Association non établie.
                  <a [href]="c.nearest.source.url" rel="noopener noreferrer" target="_blank">{{ c.nearest.source.name }} ↗</a></p>
              } @else {<small>Comparaison automatique indisponible sans WCS ICRS TAN en degrés et matrice CD complète.</small>}
              <label>Annotation<input #note maxlength="300"></label>
              <button (click)="studio.annotate(note.value);note.value=''">Ajouter</button>
            }
            @for(n of studio.annotations();track $index){<p>{{ n.x }}, {{ n.y }} · {{ n.text }}</p>}
            <a routerLink="/espace-profond">Comparer au relevé DSS2 →</a>
          </aside>
        }
      </div>
      <details class="panel"><summary>Historique de séance</summary>
        @for(log of studio.changes();track $index){<p class="rule">{{ date(log.at) }} · {{ log.description }}</p>}</details>
    </main>`,
  styles:[`[hidden]{display:none!important}canvas{display:block;width:100%;cursor:crosshair}.preview{position:relative;align-self:start}.preview i{pointer-events:none;position:absolute;transform:translate(-50%,-50%);box-shadow:0 0 0 1px #09051b;border:1px solid #48ffe2;border-radius:50%;width:12px;height:12px}.peaks{max-height:185px;overflow:auto}details{overflow-wrap:anywhere;min-width:0}`]
})
export class ImagingComponent{
  readonly studio=inject(ImageStudio);
  readonly canvas=viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  constructor(){
    effect(()=>{
      const run=this.studio.current();
      if(!run)return;
      const canvas=this.canvas().nativeElement;
      canvas.width=run.recipe.width;canvas.height=run.recipe.height;
      const ctx=canvas.getContext('2d');if(!ctx)return;
      const image=ctx.createImageData(canvas.width,canvas.height);
      const low=this.studio.low(),scale=255/(this.studio.high()-low);
      run.result.pixels.forEach((v,i)=>{
        image.data[4*i]=image.data[4*i+1]=image.data[4*i+2]=(v-low)*scale;
        image.data[4*i+3]=Number.isFinite(v)?255:0;
      });
      ctx.putImageData(image,0,0);
    });
  }
  select(event:MouseEvent){
    const canvas=this.canvas().nativeElement,box=canvas.getBoundingClientRect();
    const x=Math.floor((event.clientX-box.left)*canvas.width/box.width),y=Math.floor((event.clientY-box.top)*canvas.height/box.height);
    const value=this.studio.current()?.result.pixels[x+y*canvas.width];
    if(value!==undefined&&Number.isFinite(value))this.studio.chosen.set({x,y,value});
  }
  read(input:HTMLInputElement){void this.studio.load(Array.from(input.files??[]));input.value='';}
  date(at:number){return new Date(at).toLocaleString('fr-FR');}
  entries(meta:Record<string,string>){return Object.entries(meta);}
  png(){
    this.canvas().nativeElement.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement('a');a.download='lunaris-apercu.png';a.href=URL.createObjectURL(blob);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    });
  }
}

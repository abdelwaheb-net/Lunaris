import { Component, Injectable, inject, signal } from '@angular/core';
export interface ImageAnalysis {width:number;height:number;histogram:number[];black:number;white:number}
export interface ImageAnalyzer {analyze(file:File,canvas:HTMLCanvasElement):Promise<ImageAnalysis>}

@Injectable()
export class LocalImageAnalyzer implements ImageAnalyzer {
  async analyze(file:File,canvas:HTMLCanvasElement):Promise<ImageAnalysis>{
    if(file.size>25*1024*1024 || !['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error();
    const bitmap=await createImageBitmap(file);
    try{
      const {width,height}=bitmap;
      const factor=Math.min(1,900/Math.max(width,height));
      canvas.width=Math.max(1,Math.round(width*factor));
      canvas.height=Math.max(1,Math.round(height*factor));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw new Error();
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const histogram=Array<number>(64).fill(0);
      let black=0,white=0,count=0;
      for(let i=0;i<data.length;i+=4) {
        if(!data[i+3])continue;
        const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
        histogram[Math.floor(y/4)]++;
        if(Math.max(data[i],data[i+1],data[i+2])===255)white++;
        if(y===0)black++;
        count++;
      }
      if(!count)throw new Error();
      return {width,height,histogram,black:black*100/count,white:white*100/count};
    } finally {bitmap.close();}
  }
}
@Component({
  selector:'app-image-analysis',providers:[LocalImageAnalyzer],
  template:`
    <article class="panel stack">
      <div><h2>Exposition · analyse locale</h2>
        <small>JPEG, PNG ou WebP · 25 Mio maximum. L’image reste dans cet onglet. Aucun modèle IA connecté.</small></div>
      <input #file type="file" accept="image/jpeg,image/png,image/webp" aria-label="Importer une image"
        [disabled]="busy()" (change)="read(file,canvas)"/>
      @if(busy()){<p>Décodage de l’image…</p>}
      @if(error()){<p class="error">Format non pris en charge ou image illisible.</p>}
      <canvas #canvas [hidden]="!result()"></canvas>
      @if(result();as r){
        <div class="bars" aria-label="Histogramme de luminance, des ombres aux hautes lumières">
          @for(value of r.histogram;track $index){<i [style.height.%]="100*value/peak()"></i>}
        </div>
        <p>{{ r.width }} × {{ r.height }} px · Noir pur {{ r.black.toFixed(2) }} % · Au moins un canal saturé {{ r.white.toFixed(2) }} %</p>
        <small>Histogramme sur aperçu réduit. Si des détails importants saturent, essayez une pose plus courte. Le fond noir peut aussi provenir du traitement.</small>
        <button (click)="result.set(null);canvas.width=0">Retirer l’image</button>
      }
    </article>`,
  styles:[`canvas{max-height:320px;max-width:100%;margin:auto;border-radius:12px}.bars{height:86px;display:flex;align-items:end;gap:1px}
    i{flex:1;background:linear-gradient(#9bf0ed,#624cc9)}`]
})
export class ImageAnalysisComponent {
  private readonly analyzer:ImageAnalyzer=inject(LocalImageAnalyzer);
  readonly result=signal<ImageAnalysis|null>(null);
  readonly error=signal(false);
  readonly busy=signal(false);
  readonly peak=signal(1);
  async read(input:HTMLInputElement,canvas:HTMLCanvasElement) {
    const file=input.files?.[0];if(!file)return;
    this.result.set(null);this.busy.set(true);this.error.set(false);
    try {
      const info=await this.analyzer.analyze(file,canvas);
      this.peak.set(Math.max(...info.histogram));this.result.set(info);
    } catch {this.error.set(true);}
    finally{this.busy.set(false);input.value='';}
  }
}

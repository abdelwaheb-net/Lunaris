import { Injectable, computed, inject, signal } from '@angular/core';
import { DocumentInput } from '../../core/workspace';
import { exportJson } from '../../core/research-state';
import { DeepSpaceCatalog } from '../deep-space/catalog';
import { Frame, frame } from './frames';
import type { Recipe, Result, Role, Peak } from './pipeline';

function direction(meta:Record<string,string>,p:Peak){
  if(meta['CTYPE1']!=='RA---TAN'||meta['CTYPE2']!=='DEC--TAN'||(meta['RADESYS']??meta['RADECSYS'])!=='ICRS'||
    meta['LONPOLE']!==undefined&&Number(meta['LONPOLE'])!==180||
    ['CUNIT1','CUNIT2'].some(k=>meta[k]&&meta[k]!=='deg')||Object.keys(meta).some(k=>/^(PV|CPDIS|CROTA|PC\d|A_ORDER|B_ORDER)/.test(k)))return null;
  const n=(key:string)=>Number(meta[key]?.replace('D','E'));
  const k=Math.PI/180,ra=n('CRVAL1')*k,dec=n('CRVAL2')*k;
  const x=p.x+1-n('CRPIX1'),y=p.y+1-n('CRPIX2');
  const a=n('CD1_1'),b=n('CD1_2'),c=n('CD2_1'),d=n('CD2_2');
  if(![ra,dec,x,y,a,b,c,d].every(Number.isFinite)||Math.abs(dec)>Math.PI/2||a*d===b*c)return null;
  const u=(a*x+b*y)*k,v=(c*x+d*y)*k,den=Math.cos(dec)-v*Math.sin(dec);
  return {ra:((ra+Math.atan2(u,den))/k+360)%360,dec:Math.atan2(Math.sin(dec)+v*Math.cos(dec),Math.hypot(den,u))/k};
}
interface Run{result:Result;recipe:Recipe;inputs:Frame[];at:number}
@Injectable({providedIn:'root'})
export class ImageStudio{
  private readonly catalog=inject(DeepSpaceCatalog);
  readonly frames=signal<Frame[]>([]);
  readonly roles:Role[]=['Cible','Noir maître','Plage uniforme normalisée','Ignorer'];
  readonly recipeMedian=signal(false);
  readonly threshold=signal(5);
  readonly registered=signal(false);
  readonly current=signal<Run|null>(null);
  readonly changes=signal<{at:number;description:string}[]>([]);
  readonly annotations=signal<{x:number;y:number;text:string;time:number}[]>([]);
  readonly low=signal(0);readonly high=signal(255);
  readonly busy=signal(false);readonly error=signal('');
  readonly chosen=signal<Peak|null>(null);
  private worker?:Worker;
  readonly comparison=computed(()=>{
    const p=this.chosen(),target=this.current()?.inputs.find(f=>f.role==='Cible');
    if(!p||!target)return null;
    const sky=direction(target.meta,p);
    if(!sky)return null;
    const obj={...this.catalog.objects()[0],...sky};
    const sorted=this.catalog.objects().map(s=>({name:s.name,source:s.source,arcmin:60*this.catalog.separation(obj,s)})).sort((a,b)=>a.arcmin-b.arcmin);
    return {sky,nearest:sorted[0]};
  });
  private log(description:string){this.changes.update(old=>[{description,at:Date.now()},...old].slice(0,60));}
  private reset(){
    this.current.set(null);this.chosen.set(null);this.annotations.set([]);this.error.set('');
  }
  async load(files:File[]){
    if(this.busy()||!files.length)return;
    this.busy.set(true);this.error.set('');
    try{
      const list=this.frames().slice();
      if(list.length+files.length>12)throw new Error('Limite de 12 images dans la séance.');
      for(const file of files){
        const next=await frame(file);
        if(list.some(x=>x.digest===next.digest))throw new Error('Fichier déjà chargé · '+file.name);
        if(list.reduce((n,f)=>n+f.pixels.length,next.pixels.length)>12582912)throw new Error('La séance dépasse 12 millions de pixels.');
        list.push(next);
      }
      this.frames.set(list);this.registered.set(false);this.reset();this.log('Import · '+files.map(f=>f.name).join(', '));
    }catch(e){this.error.set(e instanceof Error?e.message:'Image illisible.');}
    finally{this.busy.set(false);}
    if(this.frames().length===1&&!this.error())this.run();
  }
  role(id:string,value:string){
    const role=this.roles.find(r=>r===value);if(!role||this.busy())return;
    this.frames.update(items=>items.map(f=>f.id===id?{...f,role}:f));this.registered.set(false);this.reset();
  }
  remove(id:string){
    if(this.busy())return;
    this.frames.update(items=>items.filter(f=>f.id!==id));this.registered.set(false);this.reset();
  }
  run(){
    if(this.busy())return;
    const inputs=this.frames().filter(f=>f.role!=='Ignorer'),target=inputs.find(f=>f.role==='Cible');
    const threshold=this.threshold();
    if(!target||!(threshold>=2&&threshold<=30)){this.error.set('Sélectionnez une cible et un seuil de 2 à 30.');return;}
    if(inputs.some(f=>f.width!==target.width||f.height!==target.height||f.fits!==target.fits)||
      this.roles.slice(1,3).some(r=>inputs.filter(f=>f.role===r).length>1)||
      inputs.some(f=>f.role!=='Cible'&&!f.fits)){
      this.error.set('Dimensions et familles de formats identiques requises. Un seul noir et une seule plage, en FITS exclusivement.');return;
    }
    if(inputs.length>1&&!this.registered()){this.error.set('Confirmez le recalage, les unités et la compatibilité des poses.');return;}
    this.reset();this.busy.set(true);
    const recipe={median:this.recipeMedian(),threshold,width:target.width,height:target.height};
    try{
      const worker=this.worker=new Worker(new URL('./image.worker',import.meta.url),{type:'module'});
      worker.onmessage=({data}:{data:{result?:Result;error?:string}})=>{
        this.finish();
        if(!data.result){this.error.set(data.error??'Données invalides.');return;}
        const result=data.result;
        this.current.set({recipe,inputs,result,at:Date.now()});this.low.set(result.low);this.high.set(result.high>result.low?result.high:result.low+1);
        this.log('Traitement · '+inputs.map(f=>f.role+' '+f.file.name).join(', ')+' · seuil '+threshold+' · médiane '+(recipe.median?'oui':'non'));
      };
      worker.onerror=()=>{this.finish();this.error.set('Traitement parallèle indisponible ou interrompu.');};
      worker.postMessage({recipe,planes:inputs.map(f=>({role:f.role,pixels:f.pixels}))});
    }catch{this.finish();this.error.set('Web Worker indisponible.');}
  }
  private finish(){this.worker?.terminate();this.worker=undefined;this.busy.set(false);}
  cancel(){if(this.worker){this.finish();this.error.set('Traitement annulé.');}}
  stretch(low:number,high:number){
    if(!(Number.isFinite(low)&&Number.isFinite(high)&&low<high)){this.error.set('Le niveau noir doit précéder le niveau blanc.');return;}
    this.low.set(low);this.high.set(high);this.error.set('');this.log('Niveaux · '+low+' à '+high);
  }
  annotate(text:string){
    const p=this.chosen();if(!p||!text.trim())return;
    this.annotations.update(a=>[...a,{x:p.x,y:p.y,text:text.trim().slice(0,300),time:Date.now()}]);
    this.log('Annotation · '+p.x+', '+p.y);
  }
  readonly capture=():DocumentInput=>{
    const run=this.current()!,{pixels,...statistics}=run.result;
    const comparison=this.comparison();
    return {title:run.inputs.find(i=>i.role==='Cible')!.file.name,kind:'Analyse',summary:'Image · '+statistics.peakCount+' maxima candidats',
      method:'Moyenne par pixel après soustraction du noir et division par la plage normalisée si fournies. Médiane optionnelle 3 × 3. Maxima stricts 3 × 3 au-dessus de la médiane + seuil × 1,4826 MAD.',
      limits:'Sans recalage, rejet cosmique, astrométrie complète ou qualification de source. Coordonnées en pixels à partir de zéro. Fichiers raster transformés en luma.',
      citations:[{name:'NASA FITS',url:'https://fits.gsfc.nasa.gov/fits_standard.html'},{name:'Photutils · maxima',url:'https://photutils.readthedocs.io/en/stable/api/photutils.detection.find_peaks.html'},
        ...(comparison?[comparison.nearest.source]:[])],
      data:{created:run.at,recipe:run.recipe,inputs:run.inputs.map(f=>({file:f.file.name,digest:f.digest,role:f.role,meta:f.meta})),
        levels:[this.low(),this.high()],annotations:this.annotations(),statistics,selected:this.chosen(),comparison},files:run.inputs.map(f=>f.file)};
  };
  export(){const {files,...value}=this.capture();exportJson('lunaris-image',value);}
  ngOnDestroy(){this.finish();}
}

import { Injectable, computed, inject, signal } from '@angular/core';
import { TimeSeriesAnalyzer, AnomalyDetectionService, Sample } from '../discovery/analysis';
import { DocumentInput, checksum } from '../../core/workspace';
import { isFits, readFits } from './fits';
import { exportJson, ResearchState } from '../../core/research-state';
import { eventURL, strain } from './gwosc';

export interface Series {
  source:string;sha256:string;axis:string;unit:string;domain:string;rows:Sample[];
  readAt:number;meta:Record<string,string>;rejected:number;file?:File;
}
export const domains=['Transit','Variabilité stellaire','Transitoire / supernova','Radio','Onde gravitationnelle'];
const max=20000;
function values(text:string,signal:boolean){
  const lines=text.trim().split(/\r?\n/);
  const header=lines.shift()?.trim().toLowerCase();
  if(header!==(signal?'seconds,value':'wavelength_nm,flux'))throw new Error('Colonnes CSV non reconnues.');
  const rows:Sample[]=[];
  let rejected=0;
  for(const line of lines){
    const fields=line.split(',').map(x=>x.trim());
    const [time,value]=fields.map(Number);
    if(fields.length!==2||fields.some(x=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x))||
      !Number.isFinite(value)||Math.abs(value)>1e100||!Number.isFinite(time)||Math.abs(time)>1e18||!signal&&time<=0){rejected++;continue;}
    rows.push({time,value});
    if(rows.length>max)throw new Error('Plus de 20 000 points. Réduisez la fenêtre avant import.');
  }
  return {rows,rejected};
}
async function readSeries(file:File,domain:string,unit:string):Promise<Series>{
  let rows:Sample[]=[],rejected=0,meta:Record<string,string>={};
  let axis=domain?'s':'nm';
  if(domain===domains[4]&&/\.(gz|txt)$/i.test(file.name)){
    ({rows,rejected,meta}=await strain(file));unit='h(t)';
  }else if(isFits(file)){
    const frame=await readFits(file);
    if(frame.axis!==1||frame.width>max)throw new Error('FITS 1D requis pour une série. Utilisez AstroImage pour les images 2D.');
    meta=frame.meta;
    const number=(key:string)=>Number(meta[key]?.replace('D','E'));
    const first=number('CRVAL1'),ref=number('CRPIX1'),step=number('CDELT1');
    const linear=[first,ref,step].every(Number.isFinite)&&step!==0&&!!meta['CUNIT1']&&
      /^(WAVE|AWAV|FREQ|TIME|LINEAR|ENERGY)$/.test(meta['CTYPE1']??'')&&!Object.keys(meta).some(k=>/^(CD|PC)1_/.test(k));
    axis=linear?meta['CUNIT1']:'pixel';
    if(domain&&(!linear||!['s','sec'].includes(axis)))throw new Error('L’axe temporel FITS doit être linéaire en secondes.');
    unit=meta['BUNIT']||unit;
    frame.pixels.forEach((value,index)=>{
      const time=linear?first+(index+1-ref)*step:index+1;
      if(Number.isFinite(value)&&Number.isFinite(time)&&Math.abs(value)<1e100)rows.push({time,value});else rejected++;
    });
  }else{
    if(file.size>3*1024*1024)throw new Error('CSV limité à 3 Mio.');
    ({rows,rejected}=values(await file.text(),!!domain));
  }
  rows.sort((a,b)=>a.time-b.time);
  if(rows.some((p,i)=>i>0&&p.time===rows[i-1].time))throw new Error('Abscisses en double. Résolvez-les avant import.');
  if(rows.length<5)throw new Error('Cinq valeurs finies et distinctes au minimum.');
  return {source:file.name,sha256:await checksum(file),file,domain,axis,unit:unit||'unité non spécifiée',rows,meta,readAt:Date.now(),rejected};
}
function candidate(domain:string,negative:boolean){
  if(domain===domains[4])return 'Inspecter les drapeaux de qualité, le bruit instrumental et la cohérence entre détecteurs. Aucune identification gravitationnelle.';
  if(domain===domains[3])return 'Comparer les canaux et les interférences radio locales avant toute attribution céleste.';
  if(domain===domains[2])return 'Comparer aux images de référence, aux défauts de soustraction et aux catalogues de transitoires.';
  if(domain===domains[1])return 'Rechercher une répétition sur plusieurs cycles et contrôler les étoiles de comparaison.';
  if(!domain)return 'Vérifier fond, étalonnage et résolution avant toute identification de raie.';
  return negative?'Contrôler la répétition des baisses de flux avec le repliement en phase.':'Contrôler la saturation et les artefacts de lecture.';
}

@Injectable()
export class SeriesLab {
  private readonly state=inject(ResearchState);
  readonly source=signal<Series|null>(null);
  readonly reference=signal<Series|null>(null);
  readonly from=signal(0);
  readonly to=signal(0);
  readonly threshold=signal(3.5);
  readonly period=signal(0);
  readonly note=signal('');
  readonly message=signal('');
  readonly busy=signal(false);
  private readonly stats=new TimeSeriesAnalyzer();
  private readonly detector=new AnomalyDetectionService();
  readonly result=computed(()=>{
    const s=this.source(),from=this.from(),to=this.to(),threshold=this.threshold(),period=this.period();
    if(!s||![from,to,to-from,threshold,period].every(Number.isFinite)||to<=from||threshold<1||threshold>20||period<0)return null;
    const points=s.rows.filter(p=>p.time>=from&&p.time<=to);
    if(points.length<5)return null;
    const stats=this.stats.describe(points);
    const events=this.detector.rank(points,stats.mid,stats.mad,threshold);
    const phase=period>0?points.map(p=>({time:((p.time-points[0].time)%period)/period,value:p.value})).sort((a,b)=>a.time-b.time):points;
    const other=this.reference();
    const compatible=other&&other.unit===s.unit&&s.unit!=='unité non spécifiée'&&other.axis===s.axis&&other.domain===s.domain;
    const compared=compatible&&other?other.rows.filter(p=>p.time>=from&&p.time<=to):[];
    const comparison=compared.length>=5?this.stats.describe(compared):null;
    const delta=comparison?stats.mid-comparison.mid:null;
    const parameters={from,to,threshold,period,origin:points[0].time};
    return {stats,events,points,phase,parameters,delta,comparison,compared,created:Date.now(),count:points.length,
      suggestion:events.length?candidate(s.domain,events.some(e=>e.delta<0)):'Aucune piste déduite du seuil actuel.',
      limits:'Aucun retrait de tendance, pondération, correction instrumentale ou test de significativité. La MAD décrit la dispersion globale. Les pics restent des candidats.',
      method:'Médiane, MAD, |0,6745 × (x − médiane) / MAD| > '+threshold+' et écart des médianes sur la plage sélectionnée.'};
  });
  set(data:Series){
    this.source.set(data);this.from.set(data.rows[0].time);this.to.set(data.rows[data.rows.length-1].time);this.period.set(0);this.note.set('');this.message.set('');
  }
  async read(file:File|undefined,domain:string,unit:string){
    if(!file||this.busy())return;
    this.busy.set(true);
    try{this.set(await readSeries(file,domain,unit.trim().slice(0,32)));}
    catch(e){this.message.set('Import refusé. '+(e instanceof Error?e.message:'Fichier illisible.'));}
    finally{this.busy.set(false);}
  }
  summarize(){
    const s=this.source(),r=this.result();
    if(!s||!r)return;
    this.state.lastAnalysis.set({source:s.source+' · SHA-256 '+s.sha256,method:r.method,created:r.created,uncertainty:r.limits,
      findings:[(s.domain||'Spectre')+' · '+r.count+' points · de '+r.parameters.from+' à '+r.parameters.to+' '+s.axis,
        'Médiane '+r.stats.mid.toPrecision(5)+' '+s.unit,r.stats.mad?r.events.length+' candidats à examiner':'MAD nulle, classement indéterminé',r.suggestion]});
    this.message.set('Résumé accessible à l’agent local dans cet onglet avec la question « Mon analyse ».');
  }
  readonly capture=():DocumentInput=>{
    const s=this.source()!,r=this.result()!,other=this.reference();
    const snapshot=({file,...value}:Series)=>value;
    const {phase,points,compared,...metrics}=r;
    const citations=[{name:'NIST · Z modifié',url:'https://itl.nist.gov/div898/handbook/eda/section3/eda35h.htm'}];
    if(s.meta['GPSSTART']||other?.meta['GPSSTART'])citations.push({name:'GWOSC · origine déclarée GW150914',url:eventURL});
    if(s.meta['SIMPLE']||other?.meta['SIMPLE'])citations.push({name:'NASA · FITS',url:'https://fits.gsfc.nasa.gov/fits_standard.html'});
    return {title:s.source,kind:'Analyse',summary:(s.domain||'Spectre')+' · '+r.count+' mesures · '+r.suggestion,limits:r.limits,method:r.method,
      citations,data:{source:snapshot(s),reference:other?snapshot(other):null,metrics,note:this.note()},
      files:[...new Set([s.file,other?.file].filter((f):f is File=>!!f))]};
  };
  export(){const {files,...report}=this.capture();exportJson('lunaris-serie',report);}
}

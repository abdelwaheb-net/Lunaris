import { Injectable, inject, signal } from '@angular/core';
import { ScientificResult } from '../../core/science-data';
import { ResearchState, exportJson } from '../../core/research-state';

export interface Sample {time:number;value:number;sigma?:number}
export interface Dataset {
  source:string;unit:'flux relatif'|'Kp';points:Sample[];
  rejected:number;duplicates:number;outOfOrder:number;retrieved:number;
}

export class DataQualityEngine {
  parse(text:string,source:string):Dataset{
    const decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
    const lines=text.trim().split(/\r?\n/);
    const header=lines.shift()?.toLowerCase().replace(/\s/g,'');
    if(header!=='time,flux'&&header!=='time,flux,sigma')throw new Error('En-tête attendu · time,flux ou time,flux,sigma');
    const count=header.split(',').length;
    const set:Dataset={source,unit:'flux relatif',points:[],duplicates:0,rejected:0,outOfOrder:0,retrieved:Date.now()};
    const times=new Set<number>();
    for(const row of lines){
      const cells=row.split(',').map(c=>c.trim());
      const time=Date.parse(cells[0]),value=Number(cells[1]),sigma=count===3?Number(cells[2]):undefined;
      if(cells.length!==count||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/.test(cells[0])||
        !Number.isFinite(time)||new Date(time).toISOString().slice(0,16)!==cells[0].slice(0,16)||
        !cells.slice(1).every(v=>decimal.test(v))||!Number.isFinite(value)||value<=0||value>1e12||sigma!==undefined&&(!Number.isFinite(sigma)||sigma<=0)){
        set.rejected++;continue;
      }
      if(times.has(time)){set.duplicates++;continue;}
      if(time<(set.points.at(-1)?.time??-Infinity))set.outOfOrder++;
      times.add(time);
      set.points.push({time,value,sigma});
      if(set.points.length>20000)throw new Error('Maximum de 20 000 mesures.');
    }
    return {...set,points:set.points.sort((a,b)=>a.time-b.time)};
  }
  kp(series:Sample[],retrieved:number):Dataset{
    const unique=new Map<number,Sample>();
    for(const sample of series)if(!unique.has(sample.time))unique.set(sample.time,sample);
    return {source:'NOAA SWPC · noaa-planetary-k-index.json',unit:'Kp',retrieved,points:[...unique.values()],
      duplicates:series.length-unique.size,rejected:0,outOfOrder:0};
  }
}

function median(values:number[]){
  const sorted=values.slice().sort((a,b)=>a-b);
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
}
export class TimeSeriesAnalyzer {
  describe(points:Sample[]){
    const values=points.map(p=>p.value),mid=median(values),mean=values.reduce((s,v)=>s+v,0)/points.length;
    const mad=median(values.map(v=>Math.abs(v-mid)));
    const std=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/(values.length-1));
    const gaps=points.slice(1).map((v,i)=>v.time-points[i].time);
    const cadence=median(gaps);
    return {mean,mid,mad,std,min:Math.min(...values),max:Math.max(...values),cadence,
      gaps:gaps.filter(g=>g>3*cadence).length,withError:points.filter(p=>p.sigma!==undefined).length};
  }
}
export class AnomalyDetectionService {
  rank(points:Sample[],mid:number,mad:number,threshold=3.5){
    if(!mad)return [];
    return points.map(p=>({...p,z:.6745*(p.value-mid)/mad,delta:p.value-mid}))
      .filter(p=>Math.abs(p.z)>threshold).sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));
  }
}
export class ResearchHypothesisManager {
  suggest(set:Dataset,low:boolean){
    return set.unit==='Kp'?'Comparer ces dates avec les bulletins géomagnétiques du SWPC et le vent solaire.':
      low?'Chercher une répétition des baisses, examiner les étoiles de comparaison et les défauts de suivi avant toute interprétation de transit.':
      'Rechercher une saturation, un rayon cosmique ou une variation intrinsèque dans des expositions indépendantes.';
  }
}

@Injectable({providedIn:'root'})
export class DiscoveryEngine {
  readonly quality=new DataQualityEngine();
  private readonly stats=new TimeSeriesAnalyzer();
  private readonly detection=new AnomalyDetectionService();
  private readonly hypotheses=new ResearchHypothesisManager();
  analyze(input:Dataset){
    if(input.points.length<5)throw new Error('Au moins 5 mesures valides et distinctes sont requises. Rejets · '+input.rejected+' · doublons · '+input.duplicates);
    const stats=this.stats.describe(input.points);
    const events=this.detection.rank(input.points,stats.mid,stats.mad);
    const trace:ScientificResult<number|null>={
      value:stats.mad?events.length:null,unit:'points atypiques',instant:Date.now(),retrieved:input.retrieved,kind:'calculation',
      method:'Z modifié = 0,6745 × (x − médiane) / MAD · seuil absolu > 3,5 · classement par |Z|',
      source:input.source,precision:'Descriptif, sans correction de tendance ou de corrélation',status:stats.mad?'available':'partial',
      uncertainty:!stats.mad?'MAD nulle, score et classement indéfinis.':
        'Dispersion MAD '+stats.mad.toPrecision(4)+' '+input.unit+'. Erreurs fournies pour '+stats.withError+'/'+input.points.length+' points, non pondérées. Aucune probabilité de détection.'};
    const findings=[input.points.length+' mesures · médiane '+stats.mid.toPrecision(5)+' '+input.unit,
      trace.value===null?'Classement impossible':events.length+' points à examiner, aucune découverte confirmée.'];
    const suggestions=[...new Set(events.map(e=>this.hypotheses.suggest(input,e.delta<0)))];
    return {input,trace,stats,events,findings,suggestions};
  }
}

export type Report=ReturnType<DiscoveryEngine['analyze']>;
@Injectable({providedIn:'root'})
export class DiscoveryReportGenerator{
  private readonly state=inject(ResearchState);
  readonly current=signal<Report|null>(null);
  readonly reference=signal<Report|null>(null);
  readonly hypothesis=signal('');
  clear(){
    this.current.set(null);this.reference.set(null);this.hypothesis.set('');this.state.lastAnalysis.set(null);
  }
  publishLocal(r:Report){
    this.current.set(r);
    this.hypothesis.set('');
    this.state.lastAnalysis.set({source:r.input.source,method:r.trace.method,uncertainty:r.trace.uncertainty,findings:r.findings,created:r.trace.instant});
  }
  download(result:Report,reference:Report|null,hypothesis:string){
    exportJson('lunaris-analyse',{version:1,status:'exploratoire',timeUnit:'ms UTC depuis 1970',result,reference,hypothesis});
  }
}

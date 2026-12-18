import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Provenance } from '../../core/provenance';
import { identifier } from '../../core/workspace';
import { assumptions, Scenario, valid, Output, standard } from './models';
import { exportJson } from '../../core/research-state';

interface Job {id:string;at:number;spec:Scenario;progress:number;status:string;result?:Output}
@Injectable({providedIn:'root'})
export class Grid{
  private readonly history=inject(Provenance);
  readonly jobs=signal<Job[]>([]);
  readonly running=computed(()=>this.jobs().filter(j=>j.status==='Calcul').length);
  readonly message=signal('');
  private readonly pool=new Map<string,Worker>();
  constructor(){inject(DestroyRef).onDestroy(()=>this.pool.forEach(worker=>worker.terminate()));}
  enqueue(spec:Scenario){
    if(!valid(spec)){this.message.set('Vérifiez le nom, les distances, la masse et le nombre de pas.');return;}
    if(this.jobs().filter(j=>!j.result&&j.status!=='Échec').length>=10){this.message.set('File pleine.');return;}
    const job:Job={id:identifier(),at:Date.now(),spec:{...spec},status:'En file',progress:0};
    this.jobs.update(list=>[job,...list.filter((j,i)=>i<23||j.status==='Calcul'||j.status==='En file')]);
    this.message.set('Scénario ajouté.');this.history.log('Simulation','Mise en file · '+spec.name);this.pump();
  }
  private patch(id:string,changes:Partial<Job>){this.jobs.update(rows=>rows.map(j=>j.id===id?{...j,...changes}:j));}
  private pump(){
    for(const j of this.jobs().slice().reverse()){
      if(this.pool.size>=2)break;
      if(j.status!=='En file')continue;
      this.patch(j.id,{status:'Calcul'});
      let timeout=0;
      const finish=(result?:Output)=>{
        window.clearTimeout(timeout);
        this.pool.get(j.id)?.terminate();this.pool.delete(j.id);
        if(result){
          this.patch(j.id,{status:'Terminé',progress:100,result});
          this.history.capture({domain:'Simulation',title:j.spec.name,inputs:standard,parameters:j.spec,method:'Kepler elliptique, Newton, vis-viva',
            revision:'two-body-1',sources:['https://ssd.jpl.nasa.gov/astro_par.html'],steps:['Conversion en km','Résolution à pas de temps constant','Échantillonnage'],limits:assumptions,result});
        }else{
          this.patch(j.id,{status:'Échec'});this.history.log('Simulation','Échec du worker · '+j.id);
        }
        queueMicrotask(()=>this.pump());
      };
      try{
        const worker=new Worker(new URL('./solver.worker',import.meta.url),{type:'module'});
        this.pool.set(j.id,worker);
        worker.onerror=()=>finish();
        worker.onmessage=({data}:MessageEvent<{progress?:number;result?:Output}>)=>{
          if(data.progress!==undefined)this.patch(j.id,{progress:data.progress});else finish(data.result);
        };
        timeout=window.setTimeout(()=>finish(),30000);worker.postMessage(j.spec);
      }catch{finish();}
    }
  }
  save(j:Job){exportJson('experience-'+j.id,{schema:'lunaris-grid-1',method:'two-body-1',assumptions,standard,...j});}
  async replay(file:File|null|undefined){
    if(!file)return;
    try{
      if(file.size>500000)throw new Error();
      const p=JSON.parse(await file.text());
      if(p.schema!=='lunaris-grid-1'||p.method!=='two-body-1'||!valid(p.spec))throw new Error();
      const {name,model,near,far,mass,steps}=p.spec;
      this.enqueue({name,model,near,far,mass,steps});
    }catch{this.message.set('Scénario illisible ou hors limites.');}
  }
}

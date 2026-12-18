import { ComputePool } from './pool';
import { Injectable, computed, inject, signal } from '@angular/core';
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
  readonly pool=inject(ComputePool);
  enqueue(spec:Scenario){
    if(!valid(spec)){this.message.set('Vérifiez le nom, les distances, la masse et le nombre de pas.');return;}
    const job:Job={id:identifier(),at:Date.now(),spec:{...spec},status:'En file',progress:0};
    this.jobs.update(list=>[job,...list.filter((j,i)=>i<23||j.status==='Calcul'||j.status==='En file')]);
    const accepted=this.pool.submit<Output>(job.id,()=>new Worker(new URL('./solver.worker',import.meta.url),{type:'module'}),job.spec,
      (status,progress,result)=>{
        this.jobs.update(list=>list.map(j=>j.id===job.id?{...j,status,progress,result}:j));
        if(result)this.history.capture({domain:'Simulation',title:spec.name,inputs:standard,parameters:job.spec,method:'Kepler elliptique, Newton, vis-viva',
          revision:'two-body-1',sources:['https://ssd.jpl.nasa.gov/astro_par.html'],steps:['Conversion en km','Résolution à pas de temps constant','Échantillonnage'],limits:assumptions,result});
      });
    if(!accepted)this.jobs.update(rows=>rows.filter(j=>j.id!==job.id));
    this.message.set(accepted?'Scénario ajouté.':'File partagée pleine.');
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

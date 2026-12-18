import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Provenance } from '../../core/provenance';

export type Phase='En file'|'Calcul'|'Échec'|'Annulé'|'Terminé';
interface Task {
  id:string;start:()=>Worker;input:unknown;
  progress:(state:Phase,n:number,result?:unknown,issue?:string)=>void;
}
@Injectable({providedIn:'root'})
export class ComputePool{
  private readonly audit=inject(Provenance);
  readonly limit=(navigator.hardwareConcurrency||2)<=2?1:2;
  readonly active=signal(0);readonly pending=signal(0);
  private waiting:Task[]=[];
  private readonly live=new Map<string,()=>void>();
  private closed=false;
  constructor(){inject(DestroyRef).onDestroy(()=>{
    this.closed=true;this.waiting=[];for(const stop of this.live.values())stop();
  });}
  submit<T>(id:string,start:()=>Worker,input:unknown,callback:(state:Phase,n:number,result?:T,issue?:string)=>void){
    if(this.closed||this.live.size+this.waiting.length>=10)return false;
    this.waiting.push({id,start,input,progress:(state,n,result,issue)=>callback(state,n,result as T|undefined,issue)});
    this.pending.set(this.waiting.length);this.audit.log('Calcul','En file · '+id);
    this.pump();return true;
  }
  cancel(id:string){
    const i=this.waiting.findIndex(task=>task.id===id);
    if(i===-1){this.live.get(id)?.();return;}
    this.waiting.splice(i,1)[0].progress('Annulé',0);this.pending.set(this.waiting.length);
    this.audit.log('Calcul','Annulation · '+id);
  }
  private pump(){
    while(!this.closed&&this.waiting.length&&this.live.size<this.limit){
      const task=this.waiting.shift()!;
      this.pending.set(this.waiting.length);
      let worker:Worker|undefined,timer=0;
      const finish=(state:Phase,result?:unknown,issue?:string)=>{
        if(!this.live.delete(task.id))return;
        window.clearTimeout(timer);worker?.terminate();this.active.set(this.live.size);
        this.audit.log('Calcul',state+' · '+task.id);
        queueMicrotask(()=>this.pump());
        task.progress(state,state==='Terminé'?100:0,result,issue);
      };
      this.live.set(task.id,()=>finish('Annulé'));this.active.set(this.live.size);
      task.progress('Calcul',0);
      try{
        worker=task.start();
        worker.onerror=worker.onmessageerror=()=>finish('Échec');
        worker.onmessage=({data}:MessageEvent<{result?:unknown;progress?:number;error?:string}>)=>{
          if(!this.live.has(task.id))return;
          if(typeof data.progress==='number')task.progress('Calcul',Math.min(data.progress,99));
          else if(typeof data.error==='string')finish('Échec',undefined,data.error.slice(0,500));
          else finish(data.result?'Terminé':'Échec',data.result);
        };
        timer=window.setTimeout(()=>finish('Échec'),30000);
        worker.postMessage(task.input);
      }catch{finish('Échec');}
    }
  }
}

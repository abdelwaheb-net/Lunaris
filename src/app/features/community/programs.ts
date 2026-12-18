import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { ObservationPlanner, targets } from '../../core/observation-planner.service';
import { record, save, stored } from '../../core/remote';
import { exportJson } from '../../core/research-state';

export interface Goal{
  target:string;objective:string;gear:string;city:string;zone:string;at:number;done:boolean;
}
export interface TelescopeAdapter{
  telemetry(signal:AbortSignal):Promise<{device:string;observed:number;altitude:number;azimuth:number}>;
}
export interface ProgramSync{
  sync(program:Goal[],version:string|null,signal:AbortSignal):Promise<{version:string;program:Goal[]}>;
}
export const TELESCOPE=new InjectionToken<TelescopeAdapter>('Telescope telemetry');
export const PROGRAM_SYNC=new InjectionToken<ProgramSync>('Observation program sync');

function validGoal(v:unknown):v is Goal{
  return record(v)&&['target','objective','gear','city','zone'].every(k=>typeof v[k]==='string')
    &&typeof v['done']==='boolean'&&typeof v['at']==='number'&&Number.isFinite(new Date(v['at']).getTime());
}
@Injectable({providedIn:'root'})
export class Programs{
  readonly planner=inject(ObservationPlanner);
  readonly instruments=signal(this.loadGear());
  readonly goals=signal(this.loadGoals());
  readonly message=signal('');
  readonly targets=targets;
  readonly pending=computed(()=>this.goals().filter(g=>!g.done).length);
  private loadGear(){
    const list=stored('gear');
    return Array.isArray(list)?list.filter((g):g is string=>typeof g==='string'):[];
  }
  private loadGoals():Goal[]{
    const list:unknown=stored('programs');
    return Array.isArray(list)?list.filter(validGoal):[];
  }
  addGear(value:string){
    const name=value.trim();
    if(!name||this.instruments().includes(name))return;
    this.instruments.update(old=>[...old,name]);
    this.persist();
  }
  add(target:string,objective:string,gear:string,local:string){
    try{
      if(!objective.trim()||!target.trim())throw new Error();
      const time=this.planner.time;
      const at=time.parse(local);
      const goal={target:target.trim(),objective:objective.trim(),gear,at,done:false,city:time.place().city,zone:time.place().timezone};
      this.goals.update(old=>[goal,...old].sort((a,b)=>a.at-b.at));
      this.persist();
    }catch{this.message.set('Vérifiez la cible, l’objectif et la date locale. Les heures ambiguës ou inexistantes sont refusées.');}
  }
  toggle(goal:Goal){
    this.goals.update(old=>old.map(g=>goal===g?{...g,done:!g.done}:g));this.persist();
  }
  select(name:string){
    const known=targets.find(t=>t.name===name);
    if(known)this.planner.target.set(known.id);
  }
  private persist(){
    const gear=save('gear',this.instruments()),goals=save('programs',this.goals());
    this.message.set(gear&&goals?'Enregistré sur cet appareil.':'Stockage incomplet. Exportez le programme avant de partir.');
  }
  export(){exportJson('programme-lunaris',{version:1,gear:this.instruments(),goals:this.goals()});}
}

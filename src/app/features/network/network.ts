import { Injectable, computed, inject, signal } from '@angular/core';
import { LocationService, validPlace } from '../../core/location.service';
import { ObservationPlanner, targets } from '../../core/observation-planner.service';
import { record, save, stored, Remote } from '../../core/remote';
import { Location } from '../../models/astronomy.models';
import { DocumentInput, identifier, Workspace } from '../../core/workspace';
import { exportJson } from '../../core/research-state';
import { Programs, TELESCOPE } from '../community/programs';
import { config } from '../../core/config';
import { TelemetryBridge } from './telemetry';

export interface Instrument {
  id:string;site:Location;name:string;kind:string;profile:string;status:string;updated:number;
}
export interface Campaign {
  id:string;title:string;site:Location;project:string;mode:'Simulation'|'Observation planifiée';
  at:number;gear:string[];goals:{name:string;done:boolean}[];log:{time:number;action:string}[];
}
function entries<T>(key:string,valid:(o:Record<string,unknown>)=>boolean):T[]{
  const list=stored(key);
  return Array.isArray(list)?list.filter(v=>record(v)&&validPlace(v['site'])&&typeof v['id']==='string'&&valid(v)):[];
}
export const sameSite=(a:Location,b:Location)=>a.latitude===b.latitude&&a.longitude===b.longitude;
@Injectable({providedIn:'root'})
export class NetworkStore{
  readonly places=inject(LocationService);
  readonly planner=inject(ObservationPlanner);
  readonly programs=inject(Programs);
  readonly targets=targets;
  readonly projects=inject(Workspace);
  readonly site=this.places.selected;
  readonly instruments=signal(entries<Instrument>('instruments5',v=>typeof v['name']==='string'&&typeof v['updated']==='number'));
  readonly campaigns=signal(entries<Campaign>('campaigns5',v=>typeof v['title']==='string'&&typeof v['at']==='number'&&
    Array.isArray(v['goals'])&&v['goals'].every(g=>record(g)&&typeof g['name']==='string'&&typeof g['done']==='boolean')&&
    Array.isArray(v['gear'])&&Array.isArray(v['log'])&&v['log'].every(e=>record(e)&&typeof e['time']==='number')));
  readonly here=computed(()=>this.instruments().filter(i=>sameSite(i.site,this.site())));
  readonly sites=computed(()=>[this.site(),...this.places.saved().filter(p=>!sameSite(this.site(),p))]);
  readonly message=signal('');
  register(kind:string,name:string,profile:string){
    if(!name.trim()||!profile.trim())return;
    const device:Instrument={name:name.trim(),profile:profile.trim(),site:this.site(),id:identifier(),kind,status:'Disponible',updated:Date.now()};
    this.instruments.update(list=>[device,...list]);this.programs.addGear(device.name+' · '+device.profile);
    this.persist();
  }
  mark(item:Instrument,status:string){
    this.instruments.update(list=>list.map(i=>item.id===i.id?{...i,status,updated:Date.now()}:i));this.persist();
  }
  create(title:string,when:string,goals:string,virtual:boolean,ids:string[],project:string){
    try{
      const at=this.planner.time.parse(when);
      const tasks=goals.split('\n').map(s=>s.trim()).filter(Boolean).map(name=>({name,done:false}));
      const devices=this.here().filter(i=>ids.includes(i.id)&&i.status==='Disponible');
      if(!tasks.length||!title.trim()||ids.length!==devices.length)throw new Error();
      const item:Campaign={id:identifier(),title:title.trim(),at,site:this.site(),project,
        mode:virtual?'Simulation':'Observation planifiée',goals:tasks,gear:devices.map(d=>d.name+' · '+d.profile),
        log:[{time:Date.now(),action:'Création du programme'}]};
      this.campaigns.update(list=>[item,...list].sort((a,b)=>a.at-b.at));this.persist();
      return item;
    }catch{this.message.set('Vérifiez le titre, les objectifs, le matériel et la date locale.');return null;}
  }
  toggle(item:Campaign,index:number){
    const goals=item.goals.map((g,i)=>i===index?{...g,done:!g.done}:g);
    const entry={time:Date.now(),action:(goals[index].done?'Terminé · ':'Réouvert · ')+goals[index].name};
    this.campaigns.update(list=>list.map(c=>c.id===item.id?{...c,goals,log:[entry,...c.log]}:c));this.persist();
  }
  private persist(){
    const a=save('instruments5',this.instruments()),b=save('campaigns5',this.campaigns());
    this.message.set(a&&b?'Enregistré sur cet appareil.':'Stockage incomplet, modifications temporaires.');
  }
  export(item:Campaign){exportJson('campagne-lunaris',item);}
  report(item:Campaign):DocumentInput{
    return {title:item.title,kind:'Campagne',summary:item.mode+' · '+item.site.city,method:'Suivi manuel des objectifs et des ressources',
      limits:'Statut déclaré localement, sans télémétrie de validation.',citations:[],data:item};
  }
}

@Injectable()
export class InstrumentTelemetry {
  private readonly adapter=inject(TELESCOPE,{optional:true})??(config.telemetry?new TelemetryBridge():null);
  readonly configured=!!this.adapter;
  readonly reading=new Remote<{device:string;observed:number;altitude:number;azimuth:number}>();
  read(){
    const adapter=this.adapter;
    if(!adapter)return;
    void this.reading.load(async signal=>{
      const v=await adapter.telemetry(signal);
      if(!v.device.trim()||!Number.isSafeInteger(v.observed)||v.observed<=0||v.observed>Date.now()+5000||
        !Number.isFinite(v.altitude)||Math.abs(v.altitude)>90||!Number.isFinite(v.azimuth)||v.azimuth<0||v.azimuth>=360)throw new Error();
      return v;
    });
  }
}

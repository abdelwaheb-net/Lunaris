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
  partners?:Location[];gearIds?:string[];durationMinutes?:number;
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
    (v['durationMinutes']===undefined||typeof v['durationMinutes']==='number'&&v['durationMinutes']>0&&v['durationMinutes']<=1440)&&
    (v['partners']===undefined||Array.isArray(v['partners'])&&v['partners'].every(validPlace))&&
    (v['gearIds']===undefined||Array.isArray(v['gearIds']))&&
    Array.isArray(v['gear'])&&Array.isArray(v['log'])&&v['log'].every(e=>record(e)&&typeof e['time']==='number'&&typeof e['action']==='string')));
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
  reserved(id:string,at:number,minutes:number){
    return this.campaigns().some(c=>c.mode==='Observation planifiée'&&c.gearIds?.includes(id)&&
      at<c.at+(c.durationMinutes??1)*60000&&c.at<at+minutes*60000);
  }
  schedule(target:string,at:number,minutes:number,ids:string[],notes:string){
    const devices=this.instruments().filter(i=>ids.includes(i.id)&&i.status==='Disponible'&&!this.reserved(i.id,at,minutes));
    if(at<=Date.now()||!devices.length||devices.length!==ids.length)return false;
    const [first,...rest]=devices;
    const item:Campaign={id:identifier(),title:'Campagne coordonnée · '+target,at,site:first.site,partners:rest.map(i=>i.site),
      durationMinutes:minutes,gearIds:ids,gear:devices.map(i=>i.site.city+' · '+i.name),project:this.projects.active()?.id??'',
      mode:'Observation planifiée',goals:devices.map(i=>({name:i.site.city+' · Observer '+target,done:false})),
      log:[{time:Date.now(),action:'Proposition acceptée localement · '+notes}]};
    this.campaigns.update(list=>[...list,item].sort((a,b)=>a.at-b.at));
    this.persist();return true;
  }
  create(title:string,when:string,goals:string,virtual:boolean,ids:string[],project:string,partners:Location[]){
    try{
      const at=this.planner.time.parse(when);
      const tasks=goals.split('\n').map(s=>s.trim()).filter(Boolean).map(name=>({name,done:false}));
      const devices=this.here().filter(i=>ids.includes(i.id)&&i.status==='Disponible');
      if(!tasks.length||!title.trim()||ids.length!==devices.length)throw new Error();
      if(!virtual&&ids.some(id=>this.reserved(id,at,1))){
        this.message.set('Un instrument est déjà planifié à cet instant.');return null;
      }
      const item:Campaign={id:identifier(),title:title.trim(),at,site:this.site(),project,partners,gearIds:ids,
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
  journal(item:Campaign,text:string,site:Location){
    if(!text.trim()||![item.site,...(item.partners??[])].some(s=>sameSite(s,site)))return;
    const entry={time:Date.now(),action:'Compte rendu déclaré · '+site.city+' · '+text.trim().slice(0,1000)};
    this.campaigns.update(list=>list.map(c=>c.id===item.id?{...c,log:[entry,...c.log]}:c));this.persist();
  }
  private persist(){
    const a=save('instruments5',this.instruments()),b=save('campaigns5',this.campaigns());
    this.message.set(a&&b?'Enregistré sur cet appareil.':'Stockage incomplet, modifications temporaires.');
  }
  export(item:Campaign){exportJson('campagne-lunaris',item);}
  report(item:Campaign):DocumentInput{
    return {title:item.title,kind:'Campagne',summary:[item.mode+' · '+item.site.city+' · '+new Date(item.at).toISOString(),
        ...item.log.filter(e=>e.action.startsWith('Compte rendu')).slice(0,4).map(e=>new Date(e.time).toISOString()+' · '+e.action)].join('\n').slice(0,5000),method:'Suivi manuel des objectifs et des ressources',
      limits:'Statut déclaré localement, sans télémétrie de validation.',citations:[],data:item};
  }
}

@Injectable({providedIn:'root'})
export class InstrumentTelemetry {
  private readonly clock=inject(ObservationPlanner).time;
  private readonly bridge=config.telemetry?new TelemetryBridge():null;
  private readonly adapter=inject(TELESCOPE,{optional:true})??this.bridge;
  readonly configured=!!this.adapter;
  readonly reading=new Remote<{device:string;observed:number;altitude:number;azimuth:number}>();
  readonly status=computed(()=>{
    const state=this.reading.status(),v=this.reading.data();
    if(!this.configured)return 'En attente de configuration';
    if(state==='loading')return 'Lecture en cours';
    if(state==='error')return this.adapter===this.bridge?this.bridge?.issue()??'En erreur':'En erreur';
    if(!v)return 'Déconnecté';
    if(this.clock.now()-v.observed>120000)return 'Indisponible · relevé ancien';
    return this.adapter===this.bridge?'Connecté au dernier relevé authentifié':'Relevé de l’adaptateur local';
  });
  read(){
    const adapter=this.adapter;
    if(!adapter||this.reading.status()==='loading')return;
    void this.reading.load(async signal=>{
      const v=await adapter.telemetry(signal);
      if(!v.device.trim()||!Number.isSafeInteger(v.observed)||v.observed<=0||v.observed>Date.now()+5000||
        !Number.isFinite(v.altitude)||Math.abs(v.altitude)>90||!Number.isFinite(v.azimuth)||v.azimuth<0||v.azimuth>=360)throw new Error();
      return v;
    });
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { Body, Observer } from 'astronomy-engine';
import { config, minute, hour } from '../../core/config';
import { getJson, numeric, record } from '../../core/remote';
import { direction } from '../../core/ephemeris';
import { Provenance } from '../../core/provenance';
import { targets } from '../../core/observation-planner.service';
import { NetworkStore, Instrument, sameSite } from './network';

export interface Availability {id:string;from:number;to:number}
interface Window {at:number;minutes:number;target:string;rank:number;sites:{device:Instrument;alt:number;cloud:number|null}[]}
interface Forecast {id:string;at:number;cloud:[number,number][]}
async function clouds(i:Instrument):Promise<Forecast>{
  const params=new URLSearchParams({latitude:i.site.latitude.toFixed(4),longitude:i.site.longitude.toFixed(4),
    hourly:'cloud_cover',forecast_days:'7',timeformat:'unixtime'});
  const response=await getJson(config.weather+'?'+params,AbortSignal.timeout(12000));
  if(!record(response)||!record(response['hourly']))throw new Error();
  const times=response['hourly']['time'],cover=response['hourly']['cloud_cover'];
  if(!Array.isArray(times)||!Array.isArray(cover))throw new Error();
  const cloud:[number,number][]=[];
  for(const [k,t] of times.entries()){
    const value=numeric(cover[k]);
    if(Number.isSafeInteger(t)&&value!==null&&value>=0&&value<=100)cloud.push([t*1000,value]);
  }
  return {id:i.id,at:Date.now(),cloud};
}
@Injectable({providedIn:'root'})
export class Coordination{
  readonly net=inject(NetworkStore);
  private readonly journal=inject(Provenance);
  readonly results=signal<Window[]>([]);readonly busy=signal(false);readonly message=signal('');
  readonly forecasts=signal<Forecast[]>([]);
  private version=0;
  private timers:Availability[]=[];
  private key='';
  reset(){this.version++;this.results.set([]);this.message.set('');}
  async propose(slots:Availability[],priorities:number[],minutes:number,min:number,limit:number,weather:boolean,strict:boolean){
    if(this.busy())return;
    this.reset();
    const token=this.version;
    const devices=this.net.instruments().filter(i=>i.status==='Disponible'&&slots.some(s=>s.id===i.id));
    if(!devices.length||devices.length>12||devices.length!==slots.length||slots.some(s=>!Number.isFinite(s.from+s.to)||s.to<=s.from||s.to-s.from>48*hour)||
       ![15,30,60,90].includes(minutes)||!(min>=0&&min<=85)||!(limit>=0&&limit<=100)||!priorities.some(p=>p>0)){
      this.message.set('Sélectionnez 1 à 12 instruments, des disponibilités de 48 h maximum et au moins une cible.');return;
    }
    this.busy.set(true);
    try{
      const forecasts:Forecast[]=[];
      if(weather)for(const device of devices){
        if(this.version!==token)return;
        try{forecasts.push(await clouds(device));}catch{/* Unavailable remains unknown. */}
      }
      if(this.version!==token)return;
      this.forecasts.set(forecasts);
      const options=new Map<string,Window>(),step=15*minute,start=Date.now();
      const reservations=this.net.campaigns().map(c=>({at:c.at,duration:c.durationMinutes,ids:c.gearIds,mode:c.mode}));
      for(const device of devices){
        const {from,to}=slots.find(s=>s.id===device.id)!;
        const site=device.site,observer=new Observer(site.latitude,site.longitude,site.elevation??0);
        const data=forecasts.find(f=>f.id===device.id)?.cloud;
        for(let at=Math.ceil(Math.max(start,from)/step)*step;at+minutes*minute<=to;at+=step){
          const instants=[at,at+minutes*minute/2,at+minutes*minute];
          if(instants.some(t=>direction(Body.Sun,t,observer,false).altitude>-12))continue;
          const values=instants.map(t=>data?.find(([time])=>Math.abs(time-t)<=hour/2)?.[1]);
          const cloud=values.every(v=>v!==undefined)?Math.max(...values as number[]):null;
          if(cloud===null?strict:cloud>limit)continue;
          targets.forEach((target,k)=>{
            if(!priorities[k])return;
            const alt=Math.min(...instants.map(t=>direction(target.id,t,observer,false).altitude));
            if(alt<min)return;
            const key=target.name+at;
            const row:Window=options.get(key)??{at,minutes,target:target.name,rank:0,sites:[]};
            if(this.net.reserved(device.id,at,minutes)||row.sites.some(r=>sameSite(r.device.site,site)))return;
            row.sites.push({device,alt,cloud});
            row.rank+=priorities[k]*(alt/90+(cloud===null?0:1-cloud/100)+1);
            options.set(key,row);
          });
        }
      }
      const sorted=[...options.values()].sort((a,b)=>b.sites.length-a.sites.length||b.rank-a.rank||a.at-b.at);
      const winners:Window[]=[];
      for(const w of sorted){
        if(!winners.some(other=>w.target===other.target&&Math.abs(other.at-w.at)<minutes*minute))winners.push(w);
        if(winners.length===10)break;
      }
      this.timers=slots;
      this.key=this.journal.capture({domain:'Coordination',title:'Fenêtres multisites',inputs:{slots,devices,forecasts,
        start,reservations},
        parameters:{minutes,min,limit,strict,priorities:targets.map((t,i)=>[t.name,priorities[i]]),sunMax:-12},
        sources:['Astronomy Engine',...(weather?['https://open-meteo.com/en/docs']:[])],revision:'mesh-1',
        method:'Pas de 15 min, hauteur minimale sur trois instants. Sites puis somme pondérée des hauteurs et du ciel dégagé.',
        steps:['Disponibilité','Nuit et élévation','Nuages','Conflits locaux','Classement'],result:winners,limits:'Sans relief, accords distants ou pointage. Nuages inconnus sans bonus.'});
      this.results.set(winners);
      this.message.set(winners.length?'Propositions locales · validez les accords des sites séparément.':'Aucune fenêtre admissible. Vérifiez les horaires, conflits et seuils.');
    }catch{this.message.set('Calcul impossible avec ces sites ou ces dates.');}
    finally{this.busy.set(false);}
  }
  confirm(w:Window){
    const ids=w.sites.map(s=>s.device.id);
    if(!this.results().includes(w)||!ids.every(id=>this.timers.some(t=>t.id===id&&t.from<=w.at&&t.to>=w.at+w.minutes*minute)))return;
    const ok=this.net.schedule(w.target,w.at,w.minutes,ids,this.key);
    this.results.set([]);
    this.message.set(ok?this.net.message()+' Ouvrez le journal des opérations.':'Créneau expiré ou instrument indisponible. Relancez la recherche.');
    this.journal.log('Coordination',this.message());
  }
}

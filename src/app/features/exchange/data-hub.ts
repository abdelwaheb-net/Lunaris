import { Injectable, computed, inject, signal } from '@angular/core';
import { registry, SyncLedger, Channel, gatewayRequired } from '../../core/registry';
import { EphemerisService } from '../../core/luminaries.service';
import { SkyForecastService } from '../../core/observation-planner.service';
import { Workspace } from '../../core/workspace';
import { normalize } from '../../core/body-facts';
import { exportJson } from '../../core/research-state';
import { Environment } from '../space-weather/environment';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { OrbitalTrack, snapshot } from '../satellites/satellites.service';
import { NearEarthObjectsService } from '../defense/near-earth.service';
import { archive } from '../defense/esa';
import { NetworkStore } from '../network/network';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';

@Injectable({providedIn:'root'})
export class DataHub{
  readonly ledger=inject(SyncLedger);
  private readonly sky=inject(EphemerisService);
  private readonly forecast=inject(SkyForecastService);
  private readonly track=inject(OrbitalTrack);
  private readonly env=inject(Environment);
  private readonly weather=inject(SpaceWeatherService);
  private readonly defense=inject(NearEarthObjectsService);
  private readonly network=inject(NetworkStore);
  private readonly space=inject(Workspace);
  private readonly ps=inject(ExoplanetsService);
  readonly filter=signal('');
  readonly available=computed(()=>registry.filter(r=>normalize(r.join(' ')).includes(normalize(this.filter()))));
  readonly actions:Partial<Record<Channel,()=>unknown>>={
    kp:()=>this.weather.refreshKp(),mag:()=>this.env.read('mag'),wind:()=>this.env.read('wind'),
    aurora:()=>this.env.aurora(),alerts:()=>this.weather.refresh('alerts'),
    cme:()=>this.weather.refresh('cme'),flares:()=>this.weather.refresh('flares'),
    cad:()=>this.defense.load('Astéroïde'),sentry:()=>this.defense.readSentry(),planets:()=>this.ps.load()
  };
  status(id:Channel){
    if(gatewayRequired(id))return 'Passerelle à configurer';
    if(id==='neo')return 'Archive du 18/12/2026';
    if(['sky','missions','projects'].includes(id))return 'Local';
    const entry=this.ledger.latest()[id];
    return entry?this.ledger.labels[entry.state]:'Non chargé';
  }
  private data(id:Channel):unknown{
    switch(id){
      case 'sky':return {site:this.sky.time.place(),time:this.sky.time.minute(),sun:this.sky.sky().sun,moon:this.sky.sky().moon};
      case 'weather':return this.forecast.forecast.data();
      case 'elements':{const o=this.track.orbit.data();return o?snapshot(o):null;}
      case 'groups':return this.track.group.data()?.map(snapshot);
      case 'kp':case 'flares':case 'cme':case 'alerts':return this.weather[id].data();
      case 'wind':case 'mag':return this.env[id].data();
      case 'aurora':return this.env.field.data();
      case 'cad':return this.defense.feed.data();
      case 'sentry':return this.defense.sentry.data();
      case 'neo':return archive;
      case 'missions':return this.network.campaigns();
      case 'projects':return this.space.documents();
      case 'planets':return this.ps.feed.data();
    }
  }
  packet(id:Channel){
    const row=registry.find(r=>r[0]===id);
    if(!row)return null;
    const data=this.data(id);
    if(data==null)return null;
    const provider=id==='elements'?this.track.orbit.data()?.source??row[1]:row[1];
    return {schema:'lunaris-space-1',channel:id,provider,subject:row[2],kind:row[3],reference:provider.includes('Saisie TLE')?null:row[5],
      fetched:this.ledger.latest()[id]?.time??null,exported:Date.now(),timeUnit:'Epoch ms UTC sauf champs datés natifs',data};
  }
  download(id:Channel){
    const packet=this.packet(id);
    if(packet)exportJson('lunaris-'+id,packet);
  }
}

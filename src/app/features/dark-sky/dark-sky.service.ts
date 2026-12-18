import { computed, effect, inject, Injectable } from '@angular/core';
import { SkyForecastService } from '../../core/observation-planner.service';
import { LocationService } from '../../core/location.service';
import { config, hour } from '../../core/config';
import { Remote, getJson, numeric, record } from '../../core/remote';
import { Location } from '../../models/astronomy.models';
import { Body, Observer } from 'astronomy-engine';
import { direction } from '../../core/ephemeris';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { PreferencesService } from '../../core/preferences.service';

interface Forecast { place:Location; time:number; cloud:number; moon:number }

@Injectable()
export class DarkSkyService {
  readonly locations=inject(LocationService);
  readonly time=inject(AstronomicalTimeService);
  readonly prefs=inject(PreferencesService);
  readonly forecast=new Remote<Forecast[]>();
  private readonly feeds=inject(SkyForecastService);
  readonly reading=this.feeds.brightness;
  readonly configured=!!config.darkness;
  readonly sites=computed(()=>{
    const here=this.locations.selected();
    return [here,...this.locations.saved().filter(p=>p.latitude!==here.latitude || p.longitude!==here.longitude)].slice(0,6);
  });
  constructor(){
    effect(()=>{this.sites();this.prefs.value().darkness;this.forecast.clear();});
  }

  measure(){this.feeds.measure();}
  compare(){
    const sites=this.sites();
    const query=new URLSearchParams({latitude:sites.map(s=>s.latitude.toFixed(4)).join(','),
      longitude:sites.map(s=>s.longitude.toFixed(4)).join(','),hourly:'cloud_cover',forecast_days:'3',timeformat:'unixtime'});
    const start=Date.now();
    const threshold=this.prefs.value().darkness;
    void this.forecast.load(async signal=>{
      const json=await getJson(config.weather+'?'+query,signal);
      const data=Array.isArray(json)?json:[json];
      if(data.length!==sites.length)throw new Error();
      const candidates:Forecast[]=[];
      for(const [index,place] of sites.entries()){
        const entry:unknown=data[index];
        if(!record(entry)||!record(entry['hourly']))throw new Error();
        const times=entry['hourly']['time'], clouds=entry['hourly']['cloud_cover'];
        if(!Array.isArray(times)||!Array.isArray(clouds))throw new Error();
        const site=new Observer(place.latitude,place.longitude,place.elevation??0);
        let best:Forecast|undefined;
        for(let i=0;i<times.length;i++){
          const time=Number(times[i])*1000, cloud=numeric(clouds[i]);
          if(!Number.isFinite(time)||time<start||time>start+24*hour||cloud===null||cloud<0||cloud>100)continue;
          if(direction(Body.Sun,time,site,false).altitude>threshold)continue;
          if(!best || cloud<best.cloud)best={place,time,cloud,moon:direction(Body.Moon,time,site).altitude};
        }
        if(best)candidates.push(best);
      }
      return candidates.sort((a,b)=>a.cloud-b.cloud);
    });
  }
}

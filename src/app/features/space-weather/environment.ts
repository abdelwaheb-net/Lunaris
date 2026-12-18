import { Injectable } from '@angular/core';
import { config, minute } from '../../core/config';
import { publicFeed, timestamp } from '../../core/science-data';
import { Remote, record, numeric, getJson } from '../../core/remote';
import type { MapPoint } from '../../shared/earth-map.component';

interface Reading{source:string;time:number;value:number;quality:number|null}
interface Aurora { instant:number; observed:number|null; points:MapPoint[] }

function readings(raw:unknown,kind:'wind'|'mag'){
  if(!Array.isArray(raw)||raw.length>50000)throw new Error();
  const samples=new Map<number,Reading>();
  for(const row of raw){
    if(!record(row)||row['active']!==true||typeof row['time_tag']!=='string'||typeof row['source']!=='string')continue;
    const iso=row['time_tag'].trim(),time=Date.parse(iso.endsWith('Z')?iso:iso+'Z');
    const value=numeric(row[kind==='wind'?'proton_speed':'bz_gsm']);
    const quality=numeric(row['overall_quality']);
    if(!Number.isFinite(time)||value===null||quality!==0||time>Date.now()+minute||
      (kind==='wind'?(value<=0||value>5000):Math.abs(value)>1000))continue;
    samples.set(time,{time,value,quality,source:row['source'].slice(0,50)});
  }
  if(raw.length&&!samples.size)throw new Error();
  return [...samples.values()].sort((a,b)=>a.time-b.time).slice(-1440);
}
@Injectable({providedIn:'root'})
export class Environment{
  readonly wind=new Remote<Reading[]>('wind');
  readonly mag=new Remote<Reading[]>('mag');
  readonly field=new Remote<Aurora>('aurora');
  read(kind:'wind'|'mag'){
    const channel=this[kind];
    if(channel.status()==='loading'||Date.now()-channel.fetched()<5*minute)return;
    void channel.load(async signal=>readings(await getJson(config.noaa+'/json/rtsw/rtsw_'+kind+'_1m.json',signal),kind),25000);
  }
  refresh(){this.read('wind');this.read('mag');this.aurora();}
  aurora(){
    if(this.field.status()==='loading'||Date.now()-this.field.fetched()<minute)return;
    void this.field.load(async signal=>{
      const data=await publicFeed('aurora',signal);
      if(!record(data)||!Array.isArray(data['coordinates']))throw new Error();
      const instant=timestamp(data['Forecast Time']), observed=timestamp(data['Observation Time']);
      if(instant===null)throw new Error();
      const points:MapPoint[]=[];
      let valid=0;
      for(const row of data['coordinates']){
        if(!Array.isArray(row))continue;
        const [lon,lat,value]=row;
        if(![lon,lat,value].every(Number.isFinite)||Math.abs(lat)>90||lon<0||lon>360||value<0||value>100)continue;
        valid++;
        if(lon%4||lat%3||!value||Math.abs(lat)>85)continue;
        points.push({name:'OVATION · '+value+'/100',coordinates:[lat,lon>180?lon-360:lon],
          color:value>=50?'#00af75':'#20cdbd',radius:1+value*.04});
      }
      if(!valid)throw new Error();
      return {instant,observed,points};
    });
  }
}

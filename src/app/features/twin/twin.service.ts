import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Body } from 'astronomy-engine';
import { SolarCalculationsService, EphemerisService } from '../../core/luminaries.service';
import { currentSky, dailySky } from '../../core/ephemeris';
import { hour, minute } from '../../core/config';
import { publicFeed, timestamp } from '../../core/science-data';
import { Remote, record } from '../../core/remote';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { OrbitalTrack, objects } from '../satellites/satellites.service';
import { EclipseCalculationsService } from '../../core/eclipse-calculations.service';
import type { Pair, MapPoint } from '../../shared/earth-map.component';

interface Aurora { instant:number; observed:number|null; points:MapPoint[] }

@Injectable()
export class TwinService {
  readonly track=inject(OrbitalTrack);
  readonly time=inject(EphemerisService).time;
  private readonly solar=inject(SolarCalculationsService);
  private readonly eclipses=inject(EclipseCalculationsService);
  readonly weather=inject(SpaceWeatherService);
  readonly field=new Remote<Aurora>();
  readonly cursor=signal<number|null>(null);
  readonly at=computed(()=>this.cursor()??this.time.minute());
  readonly day=computed(()=>dailySky(this.time.local(this.at()).toPlainDate().toString(),this.time.place()));
  readonly sky=computed(()=>currentSky(this.at(),this.day()));
  readonly pass=computed(()=>this.track.at(this.at()));
  readonly path=computed(()=>this.track.trace(this.at()));
  readonly sun=computed(()=>this.solar.subsolarPoint(new Date(this.at())));
  readonly moon=computed(()=>this.solar.subpoint(Body.Moon,new Date(this.at())));
  readonly kp=computed(()=>this.weather.kp.data()?.find(k=>k.time<=this.at()&&this.at()-k.time<3*hour));
  readonly showField=computed(()=>{
    const grid=this.field.data();
    return grid && (this.cursor()===null ? grid.instant>=this.at()-15*minute && grid.instant<=this.at()+2*hour :
      Math.abs(grid.instant-this.at())<=15*minute)?grid:null;
  });
  readonly events=computed(()=>{
    const day=this.day();
    return [...day.sun.events.map(e=>({time:e.time,name:e.rising?'Lever du Soleil':'Coucher du Soleil'})),
      ...day.moon.events.map(e=>({time:e.time,name:e.rising?'Lever de Lune':'Coucher de Lune'})),
      ...this.eclipses.calendar().filter(e=>e.peak>=day.start&&e.peak<day.end).map(e=>({time:e.peak,name:e.title}))]
      .sort((a,b)=>a.time-b.time);
  });
  readonly points=computed<MapPoint[]>(()=>{
    const place=this.time.place(),sun=this.sun(),moon=this.moon(),pos=this.pass();
    const list:MapPoint[]=[...(this.showField()?.points??[]),
      {name:place.city,coordinates:[place.latitude,place.longitude],color:'#d64682'},
      {name:'Soleil au zénith',coordinates:[sun.declination,sun.longitude],color:'#f69b18',radius:10},
      {name:'Lune au zénith',coordinates:[moon.declination,moon.longitude],color:'#7952e7',radius:8}];
    if(pos)list.push({name:this.track.object().name,coordinates:pos.coord,color:'#1477ef'});
    return list;
  });
  readonly shade=computed<Pair[]>(()=>{
    const s=this.sun(),r=Math.PI/180;
    const pole=s.declination>=0?-85:85;
    const tan=Math.tan(s.declination*r)||1e-10;
    const path:Pair[]=[[pole,-180]];
    for(let lng=-180;lng<=180;lng++){
      const lat=Math.atan(-Math.cos((lng-s.longitude)*r)/tan)/r;
      path.push([Math.max(-85,Math.min(85,lat)),lng]);
    }
    path.push([pole,180]);return path;
  });
  constructor(){
    this.update();
    void this.track.load(objects[0]);
    const timer=window.setInterval(()=>this.update(),15*minute);
    inject(DestroyRef).onDestroy(()=>clearInterval(timer));
  }
  update(){
    this.weather.refreshKp();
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

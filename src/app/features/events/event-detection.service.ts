import { Injectable, inject } from '@angular/core';
import { Body, AngleBetween, Equator, GeoVector, Ecliptic, KM_PER_AU, Observer, SearchMoonPhase, SearchRiseSet } from 'astronomy-engine';
import { Temporal } from '@js-temporal/polyfill';
import { direction } from '../../core/ephemeris';
import { dayMs, hour, minute } from '../../core/config';
import { EclipseCalculationsService } from '../../core/eclipse-calculations.service';
import { planets } from '../../core/planetary-calculations.service';
import { radii } from '../../core/body-facts';
import { Location } from '../../models/astronomy.models';

export const kinds=['Soleil','Lune','Éclipse','Conjonction','Opposition','Occultation','Météores'] as const;
type Kind=typeof kinds[number];
export interface CalendarEntry {
  time:number; kind:Kind; title:string; detail:string; visibility:string; source:string;
}
interface ObjectRef { id:Body;name:string }
const moon:ObjectRef={id:Body.Moon,name:'Lune'},sun:ObjectRef={id:Body.Sun,name:'Soleil'};
const objects=[moon,...planets];
const longitude=(b:Body,t:number)=>Ecliptic(GeoVector(b,new Date(t),true)).elon;
const delta=(x:number,y:number)=>(x-y+540)%360-180;

@Injectable()
export class EventVisibilityCalculator {
  visibility(t:number,site:Observer,...targets:Body[]) {
    if(targets.some(body=>direction(body,t,site).altitude<0))return 'Sous l’horizon';
    return direction(Body.Sun,t,site,false).altitude<=-6?'Ciel sombre ou crépuscule':'Lumière du jour ou crépuscule';
  }
  separation(a:ObjectRef,b:ObjectRef,ms:number,site:Observer) {
    const at=(p:ObjectRef)=>Equator(p.id,new Date(ms),site,true,true);
    const x=at(a),y=at(b);
    const limit=(Math.asin(radii[a.name]/(x.dist*KM_PER_AU))+Math.asin(radii[b.name]/(y.dist*KM_PER_AU)))*180/Math.PI;
    return {angle:AngleBetween(x.vec,y.vec),limit};
  }
  lunarOverlap(planet:ObjectRef,ms:number,site:Observer) {
    let left=ms-5*hour,right=ms+5*hour;
    const geometry=(t:number)=>this.separation(moon,planet,t,site);
    for(let i=0;i<23;i++){
      const step=(right-left)/3;
      if(geometry(left+step).angle<geometry(right-step).angle)right-=step;
      else left+=step;
    }
    const time=Math.round((left+right)/2),g=geometry(time);
    if(g.angle>=g.limit||Math.abs(ms-time)>5*hour-minute)return null;
    return {time,angle:g.angle};
  }
}

@Injectable()
export class EventDetectionService {
  private readonly check=inject(EventVisibilityCalculator);
  private readonly eclipses=inject(EclipseCalculationsService);
  async search(date:string,place:Location,signal:AbortSignal) {
    const first=Temporal.PlainDate.from(date);
    if(first.year<1900||first.year>2100)throw new Error();
    const start=first.toZonedDateTime(place.timezone).epochMilliseconds;
    const end=first.add({days:31}).toZonedDateTime(place.timezone).epochMilliseconds;
    const site=new Observer(place.latitude,place.longitude,place.elevation??0);
    const events:CalendarEntry[]=[];
    const push=(time:number,kind:Kind,title:string,detail:string,visibility:string)=>{
      if(time>=start&&time<end)events.push({time,kind,title,detail,visibility,source:'Astronomy Engine'});
    };
    for(const e of this.eclipses.calculate(start,site,end)){
      push(e.peak,'Éclipse',e.title,'Maximum du phénomène · visibilité sur l’ensemble des phases',
        e.visible?'Au moins une phase au-dessus de l’horizon':'Sous l’horizon');
    }
    const phases=['Nouvelle lune','Premier quartier','Pleine lune','Dernier quartier'];
    for(const [i,title] of phases.entries()){
      let t=start;
      while(t<end){
        const next=SearchMoonPhase(i*90,new Date(t),35);
        if(!next)break;
        const ms=+next.date;
        push(ms,'Lune',title,'Phase géocentrique · la phase ne garantit pas la détection du disque.',this.check.visibility(ms,site,Body.Moon));
        t=ms+dayMs;
      }
    }
    for(const b of [sun,moon])for(const sign of [-1,1]){
      let t=start;
      while(t<end){
        const crossing=SearchRiseSet(b.id,site,sign,new Date(t),(end-t)/dayMs);
        if(!crossing)break;
        const ms=+crossing.date;
        push(ms,b===moon?'Lune':'Soleil',(sign===1?'Lever':'Coucher')+(b===moon?' de Lune':' du Soleil'),
          'Azimut '+direction(b.id,ms,site).azimuth.toFixed(1)+'°','Horizon théorique');
        t=ms+minute;
      }
    }
    const pairs:{a:ObjectRef;b:ObjectRef;opposition:boolean}[]=[];
    for(const [i,a] of objects.entries())for(const b of objects.slice(i+1))pairs.push({a,b,opposition:false});
    for(const p of planets.slice(2))pairs.push({a:p,b:sun,opposition:true});
    const grid=(t:number)=>new Map([...objects,sun].map(b=>[b.id,longitude(b.id,t)] as const));
    let left=start-6*hour,before=grid(left);
    while(left<end+6*hour){
      signal.throwIfAborted();
      const right=left+12*hour,after=grid(right);
      for(const {a,b,opposition} of pairs){
        const offset=opposition?180:0;
        const diff=(g:Map<Body,number>)=>delta(g.get(a.id)!,g.get(b.id)!+offset);
        const d=diff(before),f=diff(after);
        if(d*f>0||d===0||Math.abs(d-f)>180)continue;
        let lo=left,hi=right;
        while(hi-lo>1000){
          const mid=Math.floor((hi+lo)/2);
          const v=delta(longitude(a.id,mid),longitude(b.id,mid)+offset);
          if(v*d>0)lo=mid;else hi=mid;
        }
        const at=Math.round((lo+hi)/2);
        if(opposition){
          push(at,'Opposition',a.name+' en opposition','Longitudes écliptiques géocentriques opposées au Soleil.',
            this.check.visibility(at,site,a.id));
        }else{
          const sep=this.check.separation(a,b,at,site);
          push(at,'Conjonction',a.name+' et '+b.name,'Longitudes géocentriques égales · écart local '+sep.angle.toFixed(3)+'°',
            this.check.visibility(at,site,a.id,b.id));
          if(a.id===Body.Moon && sep.angle<3){
            const overlap=this.check.lunarOverlap(b,at,site);
            if(overlap)push(overlap.time,'Occultation','Occultation possible de '+b.name+' par la Lune',
              'Minimum local estimé '+overlap.angle.toFixed(4)+'° · disques sphériques, sans relief lunaire.',
              this.check.visibility(overlap.time,site,b.id,Body.Moon));
          }
        }
      }
      left=right;before=after;
      if((left-start+6*hour)%(3*dayMs)===0)await new Promise<void>(resolve=>window.setTimeout(resolve,0));
    }
    return events.sort((x,y)=>x.time-y.time);
  }
}

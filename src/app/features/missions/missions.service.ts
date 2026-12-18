import { Injectable, computed, signal } from '@angular/core';
import { Remote, record } from '../../core/remote';
import { publicFeed, timestamp } from '../../core/science-data';

interface Mission {
  name:string; category:string; launch:string; path:string; objective:string; milestone:string;
}
export const missions:Mission[]=[
  {name:'Voyager 1',category:'Sondes',launch:'1977-09-05',path:'voyager/voyager-1',
    objective:'Étudier Jupiter, Saturne et les confins du domaine solaire.',milestone:'Août 2012 · Traversée de l’héliopause vers le milieu interstellaire.'},
  {name:'Lunar Reconnaissance Orbiter',category:'Lune',launch:'2009-06-18',path:'lro',
    objective:'Cartographier le relief, les ressources et les régions polaires de la Lune.',milestone:'Les cartes de l’orbiteur aident à caractériser les sites d’atterrissage.'},
  {name:'Juno',category:'Jupiter',launch:'2011-08-05',path:'juno',
    objective:'Sonder la structure interne, la gravité et le champ magnétique de Jupiter.',milestone:'2016 · Mise en orbite autour de Jupiter.'},
  {name:'Perseverance',category:'Mars',launch:'2020-07-30',path:'mars-2020-perseverance',
    objective:'Explorer le cratère Jezero et rechercher des indices de vie microbienne ancienne.',milestone:'2021 · Atterrissage et étude des roches martiennes.'},
  {name:'Europa Clipper',category:'Jupiter',launch:'2024-10-14',path:'europa-clipper',
    objective:'Évaluer si Europe présente des conditions propices à la vie.',milestone:'Survols programmés pour étudier sa surface, sa glace et son océan.'}
];
interface Report {title:string; time:number|null; updated:number|null; source:string; detail:string; url?:string; precision:string}
function label(value:unknown){
  return typeof value==='string'?value:record(value)&&typeof value['name']==='string'?value['name']:'';
}

@Injectable({providedIn:'root'})
export class MissionControlService {
  readonly category=signal('');
  readonly selected=signal(missions[0]);
  readonly catalogue=computed(()=>missions.filter(m=>!this.category()||m.category===this.category()));
  readonly launch=new Remote<Report[]>();
  readonly news=new Remote<Report[]>();
  ensure(kind:'launch'|'news'){
    const feed=this[kind];
    if(feed.status()!=='loading'&&Date.now()-feed.fetched()>15*60000)this.load(kind);
  }
  load(kind:'launch'|'news'){
    const launch=kind==='launch';
    void this[kind].load(async signal=>{
      const raw=await publicFeed(launch?'launches':'news',signal);
      if(!record(raw)||!Array.isArray(raw['results']))throw new Error();
      const entries:Report[]=[];
      for(const row of raw['results']){
        if(!record(row))continue;
        const title=label(launch?row['name']:row['title']);
        const url=label(row['url']);
        if(!title)continue;
        const mission=row['mission'];
        entries.push({title,time:timestamp(launch?row['net']:row['published_at']),
          updated:timestamp(launch?row['last_updated']:row['updated_at']),
          detail:launch?[label(row['status']),label(row['pad']),record(mission)?label(mission['description']):''].filter(Boolean).join(' · '):label(row['summary']),
          source:label(launch?row['launch_service_provider']:row['news_site']),
          precision:launch?label(row['net_precision']):'',url:!launch&&/^https:\/\//i.test(url)?url:undefined});
      }
      if(!entries.length&&raw['results'].length)throw new Error();
      return entries;
    });
  }
}

import { Injectable, InjectionToken, computed, inject } from '@angular/core';
import { normalize, radii } from '../../core/body-facts';
import { Citation, sources } from '../../core/science-data';
import { missions } from '../missions/missions.service';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { DeepSpaceCatalog } from '../deep-space/catalog';

export interface Entity { name:string;type:string;detail:string;source:Citation;route?:string }
export interface Relationship { from:string;to:string;label:string;source:Citation }
export interface GraphSnapshot { entities:Entity[];edges:Relationship[] }
// Backend adapters expose a bounded neighbourhood as a snapshot, never a database driver.
export interface GraphAdapter { snapshot():GraphSnapshot; readonly label:string }

export const crab={name:'NASA · M 1',url:'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-1/'};
const andromeda=(id:number)=>({name:'NASA · M '+id,url:'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-'+id+'/'});
const whirlpool={name:'NASA · M 51',url:'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/'};

@Injectable({providedIn:'root'})
class LocalGraph implements GraphAdapter {
  private readonly sky=inject(DeepSpaceCatalog);
  private readonly catalog=inject(ExoplanetsService);
  readonly label='Graphe local · sélection documentaire et catalogue chargé';
  readonly snapshot=computed<GraphSnapshot>(()=>{
    const entities:Entity[]=[],edges:Relationship[]=[];
    const edge=(from:string,label:string,to:string,source:Citation)=>edges.push({from,label,to,source});
    for(const [name,radius] of Object.entries(radii)){
      const moon=['Lune','Io','Europe','Ganymède','Callisto'].includes(name);
      const source=moon?sources.moons:name==='Soleil'?sources.sun:sources.planets;
      entities.push({name,type:moon?'Lune':name==='Soleil'?'Étoile':'Planète',source,route:'/planetarium',
        detail:(name==='Soleil'?'Rayon nominal':'Rayon moyen')+' · '+radius+' km'});
      if(name!=='Soleil')edge(name,'orbite autour de',moon?name==='Lune'?'Terre':'Jupiter':'Soleil',source);
    }
    for(const obj of this.sky.objects())entities.push({...obj,detail:obj.alias+' · J2000 · '+obj.ra+'° / '+obj.dec+'°',route:'/espace-profond'});
    entities.push({name:'SN 1054',type:'Événement',detail:'Supernova observée en 1054.',source:crab});
    edge('SN 1054','a laissé le rémanent','M 1',crab);
    edge('M 1','abrite','PSR B0531+21',crab);
    edge('M 32','est satellite de','M 31',andromeda(32));
    edge('M 110','est satellite de','M 31',andromeda(110));
    edge('M 51','interagit avec','NGC 5195',whirlpool);
    for(const m of missions){
      const source={name:'NASA · '+m.name,url:'https://science.nasa.gov/mission/'+m.path+'/'};
      entities.push({name:m.name,type:'Mission',detail:m.launch+' · '+m.objective,source,route:'/missions'});
      const targets=m.name==='Voyager 1'?['Jupiter','Saturne']:m.name==='Europa Clipper'?['Europe']:[m.category];
      for(const target of targets)edge(m.name,'a pour cible',target,source);
    }
    const hosts=new Set<string>();
    for(const p of this.catalog.all()){
      const source=sources.exoplanets;
      if(!hosts.has(p.host)){
        hosts.add(p.host);
        entities.push({name:p.host,type:'Étoile hôte',detail:'Hôte ou système stellaire · PSCompPars',source});
      }
      entities.push({name:p.name,type:'Exoplanète',detail:p.method+' · '+(p.year??'année inconnue'),route:'/exoplanetes',source});
      edge(p.name,'a pour hôte',p.host,source);
      if(p.year){
        const event='Découverte de '+p.name;
        entities.push({name:event,type:'Découverte',detail:p.year+' · '+p.method,source});
        edge(event,'concerne',p.name,source);
      }
    }
    return {entities,edges};
  });
}

export const GRAPH=new InjectionToken<GraphAdapter>('Cosmic graph',{providedIn:'root',factory:()=>inject(LocalGraph)});

@Injectable({providedIn:'root'})
export class CosmicEntityService {
  readonly graph=inject(GRAPH);
  readonly index=computed(()=>new Map(this.graph.snapshot().entities.map(e=>[e.name,e] as const)));
  readonly types=computed(()=>[...new Set(this.graph.snapshot().entities.map(e=>e.type))].sort());
  search(query:string,type:string){
    const term=normalize(query).replaceAll(' ','');
    return this.graph.snapshot().entities.filter(e=>(!type||e.type===type)&&normalize(e.name+' '+e.detail).replaceAll(' ','').includes(term)).slice(0,60);
  }
}
@Injectable({providedIn:'root'})
export class CosmicRelationshipService {
  private readonly entities=inject(CosmicEntityService);
  private readonly adjacency=computed(()=>{
    const map=new Map<string,Relationship[]>();
    for(const edge of this.entities.graph.snapshot().edges){
      for(const name of [edge.from,edge.to]){
        const list=map.get(name)??[];
        list.push(edge);
        map.set(name,list);
      }
    }
    return map;
  });
  neighbors(name:string){
    return (this.adjacency().get(name)??[]).flatMap(edge=>{
      const neighbor=this.entities.index().get(edge.from===name?edge.to:edge.from);
      return neighbor?[{edge,neighbor}]:[];
    });
  }
}

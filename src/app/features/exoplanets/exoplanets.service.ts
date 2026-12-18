import { Injectable, computed, signal } from '@angular/core';
import { Remote, numeric, record } from '../../core/remote';
import { publicFeed } from '../../core/science-data';
import { normalize } from '../../core/body-facts';
import { snapshot } from './snapshot';

type Errors = [number|null,number|null];
export interface Exoplanet {
  published:string;teff:number|null;logLuminosity:number|null;flux:number|null;equilibrium:number|null;
  axisLimited:boolean;errors:{mass:Errors;radius:Errors;period:Errors;flux:Errors};
  name:string; host:string; method:string;year:number|null;mass:number|null;radius:number|null;
  period:number|null;axis:number|null;distance:number|null;massKind:string; massLimit:number|null; radiusLimit:number|null;
}
function parse(rows:unknown[]):Exoplanet[]{
  return rows.flatMap((r):Exoplanet[]=>{
    if(!record(r)||typeof r['pl_name']!=='string'||typeof r['hostname']!=='string')return [];
    const errors=(col:string):Errors=>[numeric(r[col+'err2']),numeric(r[col+'err1'])];
    const unrestricted=(key:string)=>numeric(r[key+'lim'])===0?numeric(r[key]):null;
    return [{published:typeof r['disc_pubdate']==='string'?r['disc_pubdate']:'',
      teff:unrestricted('st_teff'),logLuminosity:unrestricted('st_lum'),flux:unrestricted('pl_insol'),
      equilibrium:numeric(r['pl_eqt']),axisLimited:numeric(r['pl_orbsmaxlim'])!==0,
      errors:{mass:errors('pl_bmasse'),radius:errors('pl_rade'),period:errors('pl_orbper'),flux:errors('pl_insol')},
      name:r['pl_name'],host:r['hostname'],year:numeric(r['disc_year']),
      method:typeof r['discoverymethod']==='string'?r['discoverymethod']:'—',mass:numeric(r['pl_bmasse']),
      massKind:typeof r['pl_bmassprov']==='string'?r['pl_bmassprov']:'',massLimit:numeric(r['pl_bmasselim']),
      radius:numeric(r['pl_rade']),radiusLimit:numeric(r['pl_radelim']),period:numeric(r['pl_orbper']),
      axis:numeric(r['pl_orbsmax']),distance:numeric(r['sy_dist'])}];
  }).sort((a,b)=>a.name.localeCompare(b.name));
}
const local=parse(snapshot);
@Injectable({providedIn:'root'})
export class ExoplanetsService {
  readonly feed=new Remote<Exoplanet[]>('planets');
  readonly all=computed(()=>this.feed.data()?.length?this.feed.data()!:local);
  readonly query=signal('');
  readonly method=signal('');
  readonly maxDistance=signal<number|null>(null);
  readonly page=signal(0);
  readonly selected=signal('TRAPPIST-1 e');
  readonly compare=signal<string[]>([]);
  readonly methods=computed(()=>[...new Set(this.all().map(p=>p.method))].sort());
  readonly filtered=computed(()=>{
    const pattern=normalize(this.query()),max=this.maxDistance();
    return this.all().filter(p=>normalize(p.name+' '+p.host).includes(pattern)&&(!this.method()||p.method===this.method())
      &&(max===null||p.distance!==null&&p.distance<=max));
  });
  readonly rows=computed(()=>this.filtered().slice(this.page()*20,this.page()*20+20));
  readonly current=computed(()=>this.all().find(p=>p.name===this.selected())??this.all()[0]);
  readonly history=computed(()=>this.all().filter(x=>x.host===this.current().host).sort((a,b)=>(a.year??Infinity)-(b.year??Infinity)||a.published.localeCompare(b.published)));
  readonly compared=computed(()=>this.all().filter(p=>this.compare().includes(p.name)));
  readonly system=computed(()=>{
    const siblings=this.all().filter(p=>p.host===this.current().host && p.axis!==null && p.axis>0);
    const outer=Math.max(...siblings.map(p=>p.axis!));
    return siblings.sort((a,b)=>a.axis!-b.axis!).map((p,i)=>{
      const r=20+118*Math.sqrt(p.axis!/outer),angle=2*Math.PI*i/siblings.length;
      return {planet:p,r,x:r*Math.cos(angle),y:r*Math.sin(angle)};
    });
  });
  toggle(name:string){
    this.compare.update(list=>list.includes(name)?list.filter(n=>n!==name):[...list,name].slice(-4));
  }
  async load(){
    this.page.set(0);
    await this.feed.load(async signal=>{
      const data=await publicFeed('exoplanets',signal);
      if(!Array.isArray(data))throw new Error();
      const list=parse(data);
      if(!list.length)throw new Error();
      return list;
    },45000);
    this.page.set(0);
  }
  details(p:Exoplanet){
    const format=(n:number|null,unit:string,lim:number|null=null)=>n==null?'—':(lim===1?'≤ ':lim===-1?'≥ ':'')+
      Number(n.toPrecision(6)).toLocaleString('fr-FR',{maximumSignificantDigits:6})+' '+unit;
    return [p.host,format(p.mass,'M⊕',p.massLimit),p.massKind||'—',format(p.radius,'R⊕',p.radiusLimit),
      format(p.distance,'pc'),format(p.period,'j'),format(p.axis,'ua'),p.method,p.year?.toString()??'—'];
  }
}

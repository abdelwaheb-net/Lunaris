import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentInput } from '../../core/workspace';
import { ArchiveComponent } from '../../shared/archive.component';
import { ExoplanetsService } from '../exoplanets/exoplanets.service';
import { Lab, Run, draft, numberLabel } from './lab';
import { constants, lookup, models, Model, problem, Recipe } from './registry';
import { visual } from './frame';
import { Line, PlotComponent } from './plot.component';
import { ViewerComponent } from './viewer.component';

const sections:Record<string,{title:string;ids:string[]}>={
  simulateur:{title:'Simulateur cosmique',ids:['web','expansion','encounter','halo','orbit',...models.map(m=>m.id)]},
  extremes:{title:'Physique extrême',ids:['hole','pulsar','binary','lens','shell','jet']},
  mondes:{title:'Mondes planétaires',ids:['world']},
  galaxies:{title:'Évolution galactique',ids:['encounter','decay','halo','web']},
  'espace-temps':{title:'Espace-temps',ids:['hole','lens','binary','jet']},
  physique:{title:'Physique fondamentale',ids:['particle','star','halo','expansion','orbit','hole']}
};

@Component({
  imports:[RouterLink,ArchiveComponent,PlotComponent,ViewerComponent],
  templateUrl:'./studio.component.html',
  styles:[`
    .studio{display:grid;grid-template-columns:minmax(275px,1fr) minmax(0,1.75fr);gap:18px;align-items:start}
    .studio>*{min-width:0}.studio input,.studio select{width:100%;min-width:0}
    .equation{font:500 1.08rem/1.65 Georgia,serif;letter-spacing:.02em;color:#c6efff;background:linear-gradient(105deg,#123056,#261d43);padding:17px;border-radius:14px;overflow-wrap:anywhere}
    .parameters{display:grid;gap:15px;grid-template-columns:repeat(auto-fit,minmax(min(134px,100%),1fr))}
    .parameters small{font-size:11px}.readings{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}
    .readings div{background:#07152b;padding:12px;border:1px solid #94a9ff27;border-radius:12px;display:grid;gap:6px}
    .readings b{font:500 1.1rem monospace;color:#98f5ff;overflow-wrap:anywhere}
    .run{display:grid;text-align:start;white-space:normal;gap:5px;width:100%}.results{overflow-wrap:anywhere}
    .info{border-inline-start:2px solid #7789f3;padding-inline-start:12px}
    @media(max-width:950px){.studio{grid-template-columns:1fr}}
  `]
})
export class StudioComponent{
  readonly db=inject(Lab);readonly catalogue=inject(ExoplanetsService);
  readonly route=inject(ActivatedRoute);readonly path=this.route.snapshot.routeConfig?.path??'simulateur';
  readonly section=sections[this.path]??sections['simulateur'];
  readonly models=[...new Set(this.section.ids)].map(id=>lookup(id)!);
  readonly model=signal(this.models[0]);readonly fmt=numberLabel;readonly visual=visual;
  readonly constants=constants;
  readonly spec=signal<Recipe>(draft(this.model()));
  readonly modified=computed(()=>{
    const spec=this.spec(),active=this.active()?.spec;
    return !active||active.name!==spec.name||this.model().fields.some(f=>spec.params[f.key]!==active.params[f.key]);
  });
  readonly issue=computed(()=>problem(this.model(),this.spec().params));
  readonly runs=computed(()=>this.db.runs().filter(r=>r.spec.model===this.model().id));
  readonly finished=computed(()=>this.runs().filter(r=>r.result));
  readonly active=computed(()=>this.finished().find(r=>r.id===this.db.selected())??this.finished()[0]);
  readonly other=signal('');readonly metric=signal(0);
  readonly overlay=computed(()=>this.finished().find(r=>r.id===this.other()&&r!==this.active()));
  readonly lines=computed<Line[]>(()=>{
    const main=this.active(),extra=this.overlay();if(!main)return [];
    const line=(r:Run,color:string):Line=>({x:r.result!.x.values,y:r.result!.curves[this.metric()].values,title:r.spec.name+' · '+this.stamp(r.at),color});
    return extra?[line(main,'#74eeff'),line(extra,'#df99ff')]:[line(main,'#74eeff')];
  });
  readonly capture=():DocumentInput=>this.db.archive(this.active()!);
  constructor(){
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(query=>{
      const run=this.db.completed().find(r=>r.id===query.get('run'));
      const selected=this.models.find(m=>m.id===(run?.spec.model??query.get('model')))??this.models[0];
      this.choose(selected);
      if(run&&run.spec.model===selected.id)this.open(run);
    });
  }
  choose(m:Model){
    this.model.set(m);this.spec.set(this.db.drafts()[m.id]??draft(m));this.metric.set(0);this.other.set('');
  }
  edit(s:Recipe){this.spec.set(s);this.db.propose(s);}
  set(key:string,value:number){
    this.edit({...this.spec(),params:{...this.spec().params,[key]:value}});
  }
  name(name:string){this.edit({...this.spec(),name});}
  reset(){this.edit(draft(this.model()));}
  open(r:Run){this.db.selected.set(r.id);this.edit(r.spec);if(this.other()===r.id)this.other.set('');}
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
  importPlanet(){
    const planet=this.catalogue.current(),s=draft(this.model()),keys:string[]=[];
    const use=(key:string,v:number|null)=>{
      const f=this.model().fields.find(a=>a.key===key)!;
      if(v!==null&&v>=f.min&&v<=f.max){s.params[key]=v;keys.push(f.label);}
    };
    if(planet.massLimit===0)use('mass',planet.mass);
    if(planet.radiusLimit===0)use('radius',planet.radius);
    if(!planet.axisLimited)use('axis',planet.axis);
    if(planet.logLuminosity!==null)use('light',10**planet.logLuminosity);
    const [ml,mh]=planet.errors.mass,[rl,rh]=planet.errors.radius;
    if(planet.massLimit===0&&planet.radiusLimit===0&&planet.mass===s.params['mass']&&planet.radius===s.params['radius']&&
      ml!==null&&ml<=0&&mh!==null&&mh>=0&&rl!==null&&rl<=0&&rh!==null&&rh>=0){
      const withErrors={...s.params,mminus:-ml,mplus:mh,rminus:-rl,rplus:rh};
      if(!problem(this.model(),withErrors)){
        s.params=withErrors;keys.push('écarts de masse et de rayon');
      }
    }
    s.name=planet.name.slice(0,90);
    s.source='Initialisation NASA PSCompPars · '+(this.catalogue.feed.data()?.length?'flux chargé':'extrait local')+' · '+planet.name+' · '+(keys.join(', ')||'aucun champ exploitable')+
      ' · provenance masse '+planet.massKind+'. Autres champs et ajustements manuels hypothétiques.';
    this.edit(s);
  }
}

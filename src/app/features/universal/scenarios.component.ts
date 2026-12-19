import { constants } from '../cosmic/registry';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DocumentInfo } from '../../core/workspace';
import { Lab, numberLabel } from '../cosmic/lab';
import { Line, PlotComponent } from '../cosmic/plot.component';
import { OrbitalTransferEngine } from '../designer/transfer';
import { fields, initial, mission, Outcome, resources, ScenarioInput, ScenarioKind, society, trajectory, validate } from './scenarios';
import { category, RecordInput, Records } from './records';

const pathKind:Record<string,ScenarioKind>={civilisations:'world',ressources:'resource',itineraires:'mission'};
interface Study {input:ScenarioInput;result:Outcome}
@Component({
  imports:[RouterLink,PlotComponent],
  templateUrl:'./scenarios.component.html',styleUrl:'./universal.css'
})
export class ScenariosComponent{
  readonly kind=pathKind[inject(ActivatedRoute).snapshot.routeConfig?.path??'civilisations'];
  readonly lab=inject(Lab);readonly store=inject(Records);readonly fmt=numberLabel;
  private readonly engine=inject(OrbitalTransferEngine);
  readonly title={world:'Civilisations planétaires',resource:'Ressources planétaires',mission:'Réseau interplanétaire'}[this.kind];
  readonly list=fields[this.kind];readonly draft=signal(initial(this.kind));
  readonly error=computed(()=>validate(this.kind,this.draft()));
  readonly transfer=computed(()=>this.error()||this.kind!=='mission'?null:trajectory(this.engine,this.draft()));
  readonly output=computed<Outcome|null>(()=>{
    if(this.error())return null;
    const input=this.draft();
    try{
      if(this.kind==='mission'){const t=this.transfer();return t?mission(input,t):null;}
      return this.kind==='world'?society(input):resources(input);
    }catch{return null;}
  });
  readonly saved=computed(()=>this.store.rows().filter(d=>category(d)===this.kind));
  readonly budgets=computed(()=>this.store.rows().filter(d=>category(d)==='resource'));
  readonly worldRun=computed(()=>this.lab.completed().find(r=>r.spec.model==='world'));
  readonly baseline=signal<Study|null>(null);readonly parent=signal<DocumentInfo|null>(null);
  readonly channel=signal(0);readonly progress=signal(40);
  readonly position=computed(()=>this.transfer()?.position(this.progress()/160));
  readonly scale=computed(()=>95/(this.transfer()?.extent??1));
  readonly path=computed(()=>this.transfer()?.path.map(v=>v.x*this.scale()+','+(-v.y*this.scale())).join(' '));
  readonly lines=computed<Line[]>(()=>{
    const out=this.output(),b=this.baseline(),i=this.channel();
    if(!out)return [];
    const lines=[{title:this.draft().title,color:'#82edff',x:out.times,y:out.curves[i].values}];
    if(b)lines.push({title:'Référence · '+b.input.title,color:'#d6a3ff',x:b.result.times,y:b.result.curves[i].values});
    return lines;
  });
  readonly record=computed<RecordInput|null>(()=>{
    const result=this.output(),input=this.draft();
    if(!result)return null;
    const title=input.title.trim(),first=result.metrics[0];
    return {kind:this.kind,title,summary:(result.stages?.[0].label??result.site?.site??'Société imaginaire')+' · '+first[0]+' '+numberLabel(first[1])+' '+first[2],
      links:input.surface?[{target:input.surface.id,relation:'intègre le bilan au sol'}]:[],
      status:'Simulation pédagogique',limits:result.limits,citations:result.refs,data:{input,result,constants,fields:this.list,created:Date.now()}};
  });
  constructor(){
    const id=inject(ActivatedRoute).snapshot.queryParamMap.get('version');
    if(id)void this.store.space.ready.then(()=>{
      const doc=this.saved().find(d=>d.id===id);
      if(doc)void this.open(doc,false);
      else this.store.notice.set('Version introuvable dans ce projet.');
    });
  }
  edit(changes:Partial<ScenarioInput>){this.draft.update(d=>({...d,...changes}));}
  set(key:string,value:number){
    this.edit({values:{...this.draft().values,[key]:value},surface:key==='to'?undefined:this.draft().surface});
  }
  async attach(doc:DocumentInfo){
    try{
      const {input}=await this.store.read<Study>(doc,'resource');
      const surface={id:doc.id,label:doc.title+' · v'+doc.version,values:input.values};
      const problem=validate('mission',{...this.draft(),surface});
      if(problem){this.store.notice.set(problem);return;}
      this.edit({surface});this.store.notice.set('Bilan lié à cette mission.');
    }catch{this.store.notice.set('Bilan local inaccessible.');}
  }
  seed(){
    const run=this.worldRun();if(!run)return;
    const fields=['mass','radius','light','albedo','axis','warming'];
    this.edit({origin:'Conditions reprises puis modifiables · '+run.id+' · '+run.spec.source,
      values:{...this.draft().values,...Object.fromEntries(fields.map(k=>[k,run.spec.params[k]]))}});
  }
  pin(){
    const result=this.output();if(!result)return;
    this.baseline.set({input:this.draft(),result});
    this.edit({title:(this.draft().title.slice(0,68)+' · variante')});
  }
  async save(revise=false){
    const rec=this.record();
    if(!rec||!rec.title||this.kind==='mission'&&!this.draft().objective.trim()){
      this.store.notice.set('Indiquez le titre et, pour une mission, son objectif.');return;
    }
    const doc=await this.store.write({...rec,parent:revise?this.parent()?.id:undefined});
    if(doc)this.parent.set(doc);
  }
  async open(d:DocumentInfo,compare:boolean){
    try{
      const data=await this.store.read<Study>(d,this.kind);
      if(validate(this.kind,data.input)||data.result.curves.length!==this.outputCount())throw new Error();
      if(compare)this.baseline.set(data);
      else{this.parent.set(d);this.draft.set(data.input);}
    }catch{this.store.notice.set('Archive incompatible ou inaccessible.');}
  }
  private outputCount(){return this.kind==='world'?5:4;}
  date(t:number){return new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';}
}

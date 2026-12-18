import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { choices } from '../cosmic/comparison';
import { numberLabel } from '../cosmic/lab';
import { Line, PlotComponent } from '../cosmic/plot.component';
import { bounds, numericFields, output, Protocol, validate } from './protocol';
import { Study } from './study';
import { Investigation } from './investigation';

@Component({
  selector:'app-design',imports:[RouterLink,PlotComponent],
  templateUrl:'./experiment.component.html',styleUrl:'./research.css'
})
export class ExperimentComponent{
  readonly engine=inject(Investigation);readonly study=input.required<Study>();
  readonly draft=linkedSignal(()=>this.study().protocol);
  readonly fields=computed(()=>numericFields(this.study().model));
  readonly field=computed(()=>this.fields().find(f=>f.key===this.draft().key)!);
  readonly channel=computed(()=>output(this.draft()));
  readonly error=computed(()=>validate(this.draft()));
  readonly changed=computed(()=>JSON.stringify(this.draft())!==JSON.stringify(this.study().protocol));
  readonly mode=linkedSignal<Study,string>({source:this.study,computation:()=> 'Scénarios'});readonly fmt=numberLabel;readonly units=choices;
  readonly lines=computed<Line[]>(()=>{
    const f=this.study().result?.findings;if(!f)return [];
    const rows=f.scenarios,c=f.paired,mode=this.mode();
    if(c&&mode==='Résidus')return [{title:'Mesure − modèle',x:c.rows.map(v=>v.t),y:c.rows.map(v=>v.delta),
      errors:c.chi2===null?undefined:c.rows.map(v=>v.error),color:'#ffcb80',dots:true}];
    if(c&&mode==='Calibration')return [{title:c.chi2===null?'RMSE · '+c.unit:'χ² brut',x:rows.map(r=>r.parameter),y:rows.map(r=>r.fit!.chi2??r.fit!.rmse),color:'#8ef8df'}];
    if(c&&mode==='Poids'&&f.interval)return [{title:'Masse de probabilité discrète',x:rows.map(r=>r.parameter),y:rows.map(r=>r.weight!),color:'#c699ff'}];
    const colors=['#66dbff','#bfa1ff','#ff9dbf','#84ebba','#fece78','#bfde87','#55acff','#fb99ff','#fb8374'];
    const lines:Line[]=rows.map((r,i)=>({title:(i===f.best?'★ ':'')+this.study().protocol.key+' = '+numberLabel(r.parameter),
      color:colors[i],x:r.x.values,y:r.y.values}));
    if(c)lines.push({title:'Mesures retenues',x:c.rows.map(v=>v.t),y:c.rows.map(v=>v.observed),errors:c.chi2===null?undefined:c.rows.map(v=>v.error),color:'#ffffff',dots:true});
    return lines;
  });
  readonly versusParameter=computed(()=>['Calibration','Poids'].includes(this.mode()));
  update(p:Partial<Protocol>){this.draft.update(d=>({...d,...p}));}
  vary(key:string){
    const f=this.fields().find(x=>x.key===key)!;
    this.update(bounds(f,this.draft().spec.params[key]));
  }
  edit(key:string,n:number){
    const s=this.draft().spec;
    this.update({spec:{...s,params:{...s.params,[key]:n}}});
  }
}

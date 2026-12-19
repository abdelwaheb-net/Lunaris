import { config } from '../../core/config';
import { HttpEngine, RemoteSeries } from './remote-engine';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { DocumentInput, identifier, Workspace } from '../../core/workspace';
import { Provenance } from '../../core/provenance';
import { exportJson } from '../../core/research-state';
import { record, save, stored } from '../../core/remote';
import { ComputePool, Phase } from '../simulation/pool';
import { constants, defaults, lookup, Model, models, Recipe, recipe, Result } from './registry';

export interface Run {
  id:string;spec:Recipe;at:number;status:Phase;progress:number;finished?:number;result?:Result;trace?:string;
}
export interface EngineGateway{
  result?(ticket:string,signal:AbortSignal):Promise<RemoteSeries>;
  label:string;
  models:readonly string[];
  submit(spec:Recipe,signal:AbortSignal):Promise<{ticket:string}>;
  status(ticket:string,signal:AbortSignal):Promise<'queued'|'running'|'failed'|'complete'|'cancelled'>;
  cancel(ticket:string,signal:AbortSignal):Promise<void>;
}
export const ENGINE=new InjectionToken<EngineGateway>('Authenticated simulation service');
const optional=stored('model-favorites-8');
export const numberLabel=(n:number)=>!Number.isFinite(n)?'—':Math.abs(n)>=100000||Math.abs(n)>0&&Math.abs(n)<.001?n.toExponential(4):String(+n.toPrecision(6));
export function draft(m:Model):Recipe{
  return {model:m.id,name:m.name,version:m.version,params:defaults(m),source:'Hypothèses réglables de l’utilisateur'};
}
@Injectable({providedIn:'root'})
export class Lab{
  readonly audit=inject(Provenance);readonly workspace=inject(Workspace);readonly pool=inject(ComputePool);
  readonly remote:EngineGateway|null=inject(ENGINE,{optional:true})??(config.computing?new HttpEngine(config.computing.label,config.computing.models):null);
  readonly externalResult=signal<RemoteSeries|null>(null);
  private remoteSpec?:Recipe;
  readonly runs=signal<Run[]>([]);
  readonly completed=computed(()=>this.runs().filter(r=>r.result));
  readonly selected=signal('');
  readonly current=computed(()=>this.completed().find(r=>r.id===this.selected())??this.completed()[0]);
  readonly favorites=signal(models.filter(m=>Array.isArray(optional)&&optional.includes(m.id)).map(m=>m.id));
  readonly message=signal('');readonly ticket=signal('');readonly remoteStatus=signal('');readonly busy=signal(false);
  readonly comparisons=signal<{title:string;at:number;run:string;rmse:number;unit:string;count:number;trace:string}[]>([]);
  readonly drafts=signal<Record<string,Recipe>>({});
  readonly latest=computed(()=>this.runs().filter(j=>j.finished).sort((a,b)=>b.finished!-a.finished!)[0]);
  favorite(id:string){
    this.favorites.update(list=>list.includes(id)?list.filter(k=>k!==id):[...list,id]);
    if(!save('model-favorites-8',this.favorites()))this.message.set('Favoris temporaires.');
  }
  propose(s:Recipe){this.drafts.update(all=>({...all,[s.model]:s}));}
  run(value:Recipe):void{
    let spec:Recipe;
    try{spec=recipe(value);}catch{this.message.set('Paramètres ou version incompatibles.');return;}
    const m=lookup(spec.model)!;
    const row:Run={id:identifier(),spec,at:Date.now(),status:'En file',progress:0};
    if(this.pool.pending()+this.pool.active()>=10){this.message.set('File partagée pleine.');return;}
    this.runs.update(list=>[row,...list.filter((j,i)=>i<15||!j.finished)]);
    this.message.set('');
    this.pool.submit<Result>(row.id,()=>new Worker(new URL('./engine.worker',import.meta.url),{type:'module'}),spec,(status,progress,result)=>{
      const done=status!=='Calcul'&&status!=='En file';
      const trace=result?this.audit.capture({domain:'Modélisation',title:spec.name,method:m.formula,revision:m.id+'@'+m.version,
        sources:[...m.references,spec.source],inputs:{constants,model:m},parameters:spec,steps:['Contrôle du domaine','Calcul local','Échantillonnage'],result,
        limits:[m.limits,...result.notes].join(' ')}):undefined;
      this.runs.update(list=>list.map(j=>j.id===row.id?{...j,status,progress,result,trace,finished:done?Date.now():undefined}:j));
      if(result)this.selected.set(row.id);
    });

  }
  package(r:Run){
    return {schema:'lunaris-cosmic-1',software:'Lunaris 10.0',model:lookup(r.spec.model),constants,spec:r.spec,at:r.at,trace:r.trace,result:r.result};
  }
  export(r:Run){exportJson('lunaris-'+r.id,this.package(r));this.audit.log('Modélisation','Export · '+r.id);}
  archive(r:Run):DocumentInput{
    const m=lookup(r.spec.model)!;
    return {kind:'Simulation',title:r.spec.name,summary:m.name+' · '+m.version+' · '+r.spec.source,method:m.formula,limits:m.limits,
      citations:m.references.map((url,i)=>({url,name:'Référence '+(i+1)})),data:this.package(r)};
  }
  decode(value:unknown){
    if(!record(value)||value['schema']!=='lunaris-cosmic-1')throw new Error();
    return recipe(value['spec']);
  }
  async external(action:'submit'|'cancel'|'status'|'result',s?:Recipe){
    const api=this.remote;
    if(!api||this.busy())return;
    if(location.protocol!=='https:'){this.remoteStatus.set('Connexion HTTPS requise.');return;}
    this.busy.set(true);
    try{
      const timeout=()=>AbortSignal.timeout(15000);
      if(action==='submit'&&s){
        const checked=recipe(s);
        if(!api.models.includes(checked.model+'@'+checked.version))throw new Error();
        if(!window.confirm('Envoyer les paramètres de '+checked.name+' à '+api.label+' et autoriser le calcul distant ?'))return;
        this.externalResult.set(null);
        const result=await api.submit({...checked,name:checked.model,source:'Paramètres autorisés'},timeout());
        if(!/^[a-zA-Z0-9_-]{1,120}$/.test(result.ticket))throw new Error();
        this.remoteSpec=checked;
        this.ticket.set(result.ticket);this.remoteStatus.set('Demande reçue · état à consulter');
      }else if(this.ticket()){
        if(action==='result'&&api.result&&this.remoteSpec){
          const series=await api.result(this.ticket(),timeout());
          if(series.model!==this.remoteSpec.model||series.version!==this.remoteSpec.version||series.ticket!==this.ticket())throw new Error();
          this.externalResult.set(series);
          this.audit.capture({domain:'Calcul distant',title:this.remoteSpec.name,method:series.method,revision:series.version,inputs:this.remoteSpec,
            parameters:this.remoteSpec.params,sources:[series.engine],steps:['Soumission consentie','Réception de la série'],result:series,limits:series.limits});
          return;
        }
        if(action==='cancel'){
          if(!window.confirm('Demander l’annulation distante ?'))return;
          await api.cancel(this.ticket(),timeout());
        }
        this.remoteStatus.set(await api.status(this.ticket(),timeout()));
      }
      this.audit.log('Moteur externe',this.remoteStatus());
    }catch{this.remoteStatus.set('État inconnu. Vérifier auprès du fournisseur avant toute nouvelle demande.');}
    finally{this.busy.set(false);}
  }
}

import { Injectable, computed, inject, signal } from '@angular/core';
import { identifier, checksum } from '../../core/workspace';
import { Entity } from '../graph/cosmic-graph';
import { Lab } from '../cosmic/lab';
import { lookup, recipe, Recipe, constants } from '../cosmic/registry';
import { Phase } from '../simulation/pool';
import { algorithm, Experiment, Findings, Protocol, design, validate, output } from './protocol';
import { profiles, stages, hypotheses, Study, lastStage, Slot } from './study';
import { Journal } from './journal';
import { Director } from './director';
import { readExperiment } from './replay';
import { Article, secureUrl } from './literature';

interface Work {id:string;phase:Phase;progress:number}
interface Packet {findings:Findings}
@Injectable({providedIn:'root'})
export class Investigation{
  readonly journal=inject(Journal);readonly lab=inject(Lab);private readonly director=inject(Director);
  readonly study=this.journal.study;readonly message=this.journal.message;
  readonly task=signal<Work|null>(null);readonly preparing=signal(false);
  readonly busy=computed(()=>this.journal.busy()||this.preparing()||!!this.task());
  readonly locked=computed(()=>this.busy()||this.journal.history());
  async importFile(file:File|null|undefined,author:string){
    if(!file||this.busy())return false;
    const project=this.journal.space.active()?.id;
    try{
      const {question,request,origin}=await readExperiment(file);
      if(!project||this.journal.space.active()?.id!==project)return false;
      return this.start(question,author,request.protocol.spec,undefined,{request,origin});
    }catch{this.message.set('Fichier incompatible, trop volumineux ou paramètres hors domaine.');return false;}
  }
  async start(question:string,author:string,spec:Recipe,object?:Entity,replay?:{request:Experiment;origin:string}){
    const project=this.journal.space.active();
    if(!project||!author.trim()||!question.trim()||this.busy()){this.message.set('Indiquez un projet, une question et un responsable.');return false;}
    const model=lookup(spec.model)!,p=replay?.request.protocol??design(spec),id=identifier();
    if(validate(p)){
      this.message.set('Grille initiale incompatible. Choisissez le modèle sans préremplissage et ajustez les paramètres dans le protocole.');return false;
    }
    const s:Study={schema:'investigation-1',id,project:project.id,at:Date.now(),question:question.trim(),author:author.trim(),object,
      model,protocol:p,data:replay?.request.data,theories:hypotheses(id,model,p),articles:[],slots:[],agents:[],notes:[],log:[],decisions:[],revision:0};
    this.preparing.set(true);
    try{
      s.agents=await this.director.examine(s);
      return await this.journal.commit(s,replay?'Entrées importées, déclarations non vérifiées · '+replay.origin:'Plan proposé · '+s.agents.length+' contributions locales',s.author,true);
    }catch{this.message.set('Préparation impossible. Vérifiez le modèle.');return false;}
    finally{this.preparing.set(false);}
  }
  private async save(s:Study,text:string,by=s.author){
    const next={...s,report:undefined};
    const previouslyBusy=this.preparing();
    this.preparing.set(true);
    try{
      next.agents=await this.director.examine(next);
      return await this.journal.commit(next,text,by);
    }catch{this.message.set('Révision interrompue. Reprenez le dossier enregistré.');return false;}
    finally{this.preparing.set(previouslyBusy);}
  }
  private revise(s:Study,request:Experiment){
    const f=s.result?.findings,c=f?.paired;
    const prior=s.result&&f?{id:s.result.id,key:s.protocol.key,unit:output(s.protocol).yUnit,effect:f.effect,rmse:c?.rmse,
      parameter:f.best!==undefined?f.scenarios[f.best].parameter:undefined}:s.prior;
    return {...s,protocol:request.protocol,data:request.data,prior,theories:hypotheses(identifier(),s.model,request.protocol),
      decisions:[],approved:undefined,result:undefined,failure:undefined,pending:undefined,report:undefined};
  }
  async protocol(s:Study,p:Protocol,approve:boolean){
    if(this.locked())return;
    const issue=validate(p);
    if(issue||p.spec.model!==s.model.id){this.message.set(issue||'Modèle incompatible.');return;}
    const changed=JSON.stringify(s.protocol)!==JSON.stringify(p);
    const data=s.protocol.curve===p.curve?s.data:undefined;
    if(approve&&data&&!data.checkedBy){this.message.set('Examinez la provenance du CSV avant approbation.');return;}
    if(p.gaussian&&!data?.csv.trim().startsWith('x,y,sigma')){this.message.set('Joignez un CSV avec sigma avant de choisir cette analyse.');return;}
    const next=changed?this.revise(s,{protocol:p,data}):{...s};
    if(approve)next.approved={by:s.author,at:Date.now(),text:'Protocole et domaine relus'};
    await this.save(next,approve?'Protocole approuvé localement':'Protocole enregistré');
  }
  async attach(s:Study,file:File|null|undefined,source:string,version:string,xUnit:string,yUnit:string,offset:number){
    if(this.locked())return;
    this.preparing.set(true);
    try{
      if(!file||file.size>1048576||!source.trim()||!version.trim()||!Number.isFinite(offset))throw new Error();
      const csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const lines=csv.trim().split(/\r?\n/);
      if(!['x,y','x,y,sigma'].includes(lines[0].trim())||lines.length<3||lines.length>3001)throw new Error();
      const digest=globalThis.crypto?.subtle?await checksum(file):'SHA-256 indisponible';
      const data={csv,digest,file:file.name,source:source.trim(),version:version.trim(),xUnit,yUnit,offset,at:Date.now(),checkedBy:''};
      await this.save(this.revise(s,{protocol:{...s.protocol,gaussian:false},data}),'Série jointe · '+file.name);
    }catch{this.message.set('CSV UTF-8 attendu avec 2 à 3 000 lignes, 1 Mio maximum, source et version renseignées.');}
    finally{this.preparing.set(false);}
  }
  async detach(s:Study){
    if(!this.locked())await this.save(this.revise(s,{protocol:{...s.protocol,gaussian:false}}),'Version sans série observationnelle');
  }
  async verify(s:Study){
    if(s.data&&!this.locked())await this.save({...s,data:{...s.data,checkedBy:s.author}},'Provenance et unités relues par '+s.author);
  }
  async launch(s:Study){
    if(this.locked()||s!==this.study()||!s.approved||s.data&&!s.data.checkedBy)return;
    const request:Experiment={protocol:s.protocol,data:s.data};
    const id=identifier();
    const checkpoint={...s,pending:id,failure:undefined};
    if(!await this.journal.commit(checkpoint,'Demande locale · '+id))return;
    const current=this.study();
    if(!current||current.pending!==id)return;
    this.task.set({id,phase:'En file',progress:0});
    const accepted=this.lab.pool.submit<Packet>(id,()=>new Worker(new URL('./sweep.worker',import.meta.url),{type:'module'}),request,
      (phase,progress,packet,issue)=>{
        if(phase==='En file'||phase==='Calcul')this.task.set({id,phase,progress});
        else void this.finish(current,id,request,packet,phase==='Annulé'?'Calcul annulé':issue||'Calcul interrompu ou délai dépassé.');
      });
    if(!accepted)await this.finish(current,id,request,undefined,'File pleine. Relancez ultérieurement.');
  }
  private async finish(s:Study,id:string,request:Experiment,packet:Packet|undefined,reason:string){
    try{
      const findings=packet?.findings;
      if(!findings){
        const failure=reason;
        await this.journal.commit({...s,pending:undefined,failure},failure);return;
      }
      const trace=this.journal.audit.capture({domain:'Investigation',title:s.question,revision:algorithm,inputs:{request,constants,model:s.model},
        parameters:s.protocol,sources:[...s.model.references,...(s.data?[s.data.source]:[])],steps:['Grille','Interpolation','Sensibilité','Analyse des résidus'],
        result:findings,method:s.model.formula,limits:[s.model.limits,...findings.notes].join(' ')});
      const previous=s.result;
      const identical=previous?JSON.stringify(previous.findings)===JSON.stringify(findings):undefined;
      const result={request,id,findings,trace,at:Date.now(),repeats:previous?.id,identical};
      await this.save({...s,result,pending:undefined,decisions:identical===false?[]:s.decisions},'Résultats · '+trace+
        (previous?identical?' · recalcul identique':' · divergence':''));
    }catch{this.message.set('Résultat non archivé. Reprenez le dernier protocole sauvegardé.');}
    finally{this.task.set(null);}
  }
  sendToStudio(s:Study,index:number){
    const p=s.protocol,v=s.result!.findings.scenarios[index];
    const spec=recipe({...p.spec,params:{...p.spec.params,[p.key]:v.parameter},source:'Investigation '+s.id+' · '+s.result!.id});
    this.lab.propose(spec);
  }
  addArticle(s:Study,a:Article){
    if(!secureUrl(a.url)||s.articles.length>=24||s.articles.some(item=>item.url===a.url&&item.title===a.title)){
      this.message.set('Notice déjà retenue, URL invalide ou limite de 24 notices atteinte.');return;
    }
    if(!this.locked())void this.save({...s,articles:[...s.articles,a]},'Notice · '+a.title);
  }
  addSlot(s:Study,slot:Slot){
    if(!this.locked())return this.save({...s,slots:[...s.slots,slot]},'Programme local · '+slot.target);
    return Promise.resolve(false);
  }
  annotate(s:Study,by:string,profile:string,kind:string,subject:string,text:string){
    if(!by.trim()||!text.trim()||!subject.trim()||!profiles.some(p=>p===profile)||profile==='Observateur'||
      kind==='Responsabilité'&&!['Administrateur','Chercheur'].includes(profile)||this.locked()){
      this.message.set('Vérifiez le profil, l’auteur, la cible et la contribution.');return;
    }
    const note={by:by.trim(),profile,kind,subject:subject.trim(),text:text.trim(),at:Date.now()};
    void this.journal.commit({...s,report:undefined,notes:[note,...s.notes]},kind+' · '+subject,note.by);
  }
  decide(s:Study,by:string,target:string,stage:string,text:string,reference:string){
    if(this.locked())return;
    const name=by.trim(),url=reference.trim(),before=lastStage(s,target);
    const independent=normalizeName(name)!==normalizeName(s.author);
    if(!name||!text.trim()||!stages.some(t=>t===stage)||stage===before||url&&!secureUrl(url)||
      !s.result||![...s.theories.map(h=>h.id),'résultat',...s.result.findings.anomalies.map(a=>'Ligne '+a.line)].includes(target)){
      this.message.set('Un résultat, une décision différente, une justification et un auteur sont nécessaires. Les références utilisent HTTPS.');return;
    }
    if((stage===stages[5]||stage===stages[6])&&(!url||!independent||!s.result.identical||
        (stage===stages[5]?before!==stages[4]:before!==stages[5]||s.decisions.some(d=>d.target===target&&d.stage===stages[5]&&normalizeName(d.by)===normalizeName(name))))){
      this.message.set('Recalcul identique, avis indépendant demandé, reproduction puis expertise distincte avec référence HTTPS requis.');return;
    }
    const decision={by:name,text:text.trim(),stage,reference:url,target,at:Date.now()};
    void this.save({...s,decisions:[decision,...s.decisions]},'Avis déclaré · '+stage,name);
  }
}
const normalizeName=(s:string)=>s.trim().toLocaleLowerCase('fr');

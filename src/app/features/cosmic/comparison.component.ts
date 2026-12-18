import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { exportJson } from '../../core/research-state';
import { checksum, DocumentInput } from '../../core/workspace';
import { ArchiveComponent } from '../../shared/archive.component';
import { choices, compare, Comparison } from './comparison';
import { Lab, numberLabel, Run } from './lab';
import { lookup } from './registry';
import { Line, PlotComponent } from './plot.component';

interface Study{run:Run;csv:string;hash:string;source:string;file:string;comparison:Comparison;trace:string;at:number}
const limits='Écarts observation − modèle. Incertitudes déclarées sur y uniquement. Aucun ajustement automatique. Le χ² suppose des erreurs indépendantes. La distance entre distributions est descriptive.';
@Component({
  imports:[RouterLink,ArchiveComponent,PlotComponent],
  template:`
    <main class="module stack">
      <header><p class="kicker">Observation vs Simulation</p><h1>Confronter les mesures au modèle</h1>
        <p>Utilisez des données dont la grandeur et l’origine sont comparables. L’import reste local.</p></header>
      @if(db.current();as r){
        <section class="panel stack">
          <div class="grid">
            <label>Simulation<select #job (change)="select(job.value)">@for(j of db.completed();track j.id){
              <option [value]="j.id" [selected]="r.id===j.id">{{ j.spec.name }} · {{ stamp(j.at) }}</option>}</select></label>
            <label>Grandeur<select #axis (change)="channel.set(+axis.value)">
              @for(c of r.result!.curves;track $index){<option [value]="$index" [selected]="$index===index()">{{ c.label }} ({{ c.unit }})</option>}
            </select></label>
          </div>
          @for(key of [r.id+'-'+index()];track key){
            <div class="grid">
              <label>Unité de x · {{ r.result!.x.label }}<select #ux>
                @for(u of units(r.result!.x.unit);track u){<option [selected]="u===r.result!.x.unit">{{ u }}</option>}</select></label>
              <label>Unité de y et σ<select #uy>
                @for(u of units(r.result!.curves[index()].unit);track u){<option [selected]="u===r.result!.curves[index()].unit">{{ u }}</option>}</select></label>
              <label>Décalage après conversion ({{ r.result!.x.unit }})<input type="number" step="any" value="0" #offset></label>
            </div>
            <label>Provenance, cible, origine de l’axe et calibration<input #source maxlength="600" placeholder="Instrument, référence, époque et corrections"></label>
            <label>CSV UTF-8 · x,y ou x,y,sigma · point décimal · 2 à 3 000 mesures · 1 Mio maximum
              <input type="file" accept=".csv,text/csv" #file></label>
            <button class="primary" [disabled]="busy()" (click)="compute(r,index(),source.value,file.files?.item(0),ux.value,uy.value,offset.valueAsNumber)">Comparer les mesures</button>
          }
          <small>Abscisses numériques relatives, toutes distinctes. σ positif facultatif. Les lignes hors domaine figurent dans le rapport.</small>
          @if(error()){<p role="alert">{{ error() }}</p>}
        </section>
      }@else{<section class="panel"><p>Lancez d’abord une expérience dans cet onglet.</p><a routerLink="/simulateur">Ouvrir le simulateur →</a></section>}
      @if(study();as s){
        @let c=s.comparison;
        <article class="panel stack">
          <p class="kicker">Dernière comparaison · {{ stamp(s.at) }}</p>
          <h2>{{ s.run.spec.name }} · {{ s.run.result!.curves[c.curve].label }}</h2>
          <p>{{ s.source }} · {{ s.file }}</p>
          <small>{{ c.transformations.method }} · x × {{ fmt(c.transformations.k) }} + {{ c.transformations.offset }} · y × {{ fmt(c.transformations.scale) }}</small>
          <b>{{ c.rows.length }} paires · {{ c.outside.length }} mesures hors domaine</b>
          <div class="row">@for(mode of modes;track mode){
            <button (click)="view.set(mode)" [attr.aria-pressed]="mode===view()">{{ mode }}</button>}</div>
          <app-science-plot [lines]="lines()" [xlabel]="view()==='Quantiles'?'Rang centré':s.run.result!.x.label+' ('+c.axis+')'" [ylabel]="view()+' · '+c.unit"/>
          <div class="grid">
            <p>Biais · {{ fmt(c.bias) }} {{ c.unit }}</p><p>Écart absolu moyen · {{ fmt(c.mae) }} {{ c.unit }}</p>
            <p>RMSE · {{ fmt(c.rmse) }} {{ c.unit }}</p><p>Distance entre répartitions · {{ fmt(c.distance) }}</p>
            <p>χ² brut · {{ c.chi2===null?'σ absent':fmt(c.chi2) }}</p>
          </div>
          <small>{{ limits }}</small>
          <details><summary>Écarts individuels et exclusions</summary>
            <div style="max-height:300px;overflow:auto">
              @for(v of c.rows;track v.line){<p>L{{ v.line }} · x {{ fmt(v.t) }} · mesure {{ fmt(v.observed) }} · modèle {{ fmt(v.expected) }} · Δ {{ fmt(v.delta) }}</p>}
              @for(v of c.outside;track v.line){<p>L{{ v.line }} · x {{ fmt(v.t) }} hors domaine · mesure {{ fmt(v.observed) }}</p>}
            </div>
          </details>
          <button (click)="download()">Exporter le rapport et les données privées</button><app-archive [capture]="capture"/>
        </article>
      }
      <a routerLink="/provenance">Consulter les dossiers et empreintes →</a>
    </main>`
})
export class ComparisonComponent{
  readonly db=inject(Lab);readonly units=choices;readonly fmt=numberLabel;readonly limits=limits;
  readonly channel=signal(0);readonly busy=signal(false);readonly error=signal('');
  readonly modes=['Courbes','Résidus','Quantiles'];readonly view=signal('Courbes');
  readonly index=computed(()=>this.db.current()?.result?.curves[this.channel()]?this.channel():0);
  readonly study=signal<Study|null>(null);
  readonly lines=computed<Line[]>(()=>{
    const s=this.study();if(!s)return [];
    const r=s.run.result!,c=s.comparison,rows=c.rows,errors=c.chi2!==null?rows.map(v=>v.error):undefined;
    const x=rows.map(v=>v.t),sim='#86dfff',obs='#ffc48b';
    if(this.view()==='Résidus')return [{x,y:rows.map(v=>v.delta),title:'Résidus',color:obs,dots:true,errors}];
    if(this.view()==='Quantiles'){
      const q=rows.map((_,i)=>(i+.5)/rows.length);
      return [{x:q,y:rows.map(v=>v.observed).sort((a,b)=>a-b),title:'Mesures',color:obs},
        {x:q,y:rows.map(v=>v.expected).sort((a,b)=>a-b),title:'Modèle apparié',color:sim}];
    }
    return [{x:r.x.values,y:r.curves[c.curve].values,title:'Simulation',color:sim},
      {x,y:rows.map(v=>v.observed),title:errors?'Mesures ± σ':'Mesures',color:obs,dots:true,errors}];
  });
  stamp(t:number){return new Date(t).toLocaleString('fr-FR');}
  select(id:string){this.db.selected.set(id);this.channel.set(0);}
  async compute(run:Run,index:number,source:string,file:File|null|undefined,ux:string,uy:string,offset:number){
    if(this.busy())return;
    this.busy.set(true);this.error.set('');this.study.set(null);
    try{
      if(!file||file.size>1048576||!source.trim())throw new Error('Indiquez la provenance et choisissez un CSV de 1 Mio au plus.');
      const csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      const comparison=compare(run.result!,index,csv,ux,uy,offset);
      const hash=globalThis.crypto?.subtle?await checksum(file):'SHA-256 indisponible';
      const at=Date.now();
      const trace=this.db.audit.capture({domain:'Comparaison',title:run.spec.name,method:comparison.transformations.method,revision:'paired-1',
        sources:[source,...lookup(run.spec.model)!.references],inputs:{simulation:this.db.package(run),csv,hash,file:file.name},
        parameters:{index,ux,uy,offset},steps:['Conversion','Appariement','Résidus et répartitions empiriques'],result:comparison,limits});
      this.study.set({run,csv,source,hash,trace,comparison,file:file.name,at});
      this.db.comparisons.update(rows=>[{run:run.id,title:run.spec.name,unit:comparison.unit,at,trace,rmse:comparison.rmse,count:comparison.rows.length},...rows].slice(0,20));
    }catch(e){this.error.set(e instanceof Error?e.message:'Fichier incompatible.');}
    finally{this.busy.set(false);}
  }
  readonly capture=():DocumentInput=>{
    const s=this.study()!,m=lookup(s.run.spec.model)!;
    return {kind:'Analyse',title:'Écarts · '+s.run.spec.name,summary:s.source+' · RMSE '+s.comparison.rmse+' '+s.comparison.unit,
      method:s.comparison.transformations.method,limits,citations:m.references.map(url=>({name:m.name,url})),
      data:{...s,run:this.db.package(s.run),limits,revision:'paired-1'}};
  };
  download(){exportJson('lunaris-comparaison',this.capture());}
}

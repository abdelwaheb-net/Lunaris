import { DiscoveryEngine } from '../discovery/analysis';
import { record } from '../../core/remote';
import { ActivatedRoute } from '@angular/router';
import { Component, computed, inject, signal } from '@angular/core';
import { Provenance } from '../../core/provenance';
import { checksum } from '../../core/workspace';
import { exportJson } from '../../core/research-state';

@Component({
  template:`
    <main class="module stack">
      <header><p class="kicker">Scientific Trust & Provenance · Web Crypto</p><h1>Traçabilité scientifique</h1>
        <p>Dossiers privés de cet onglet · 40 au maximum, selon leur volume. Exportez avant de fermer la page.</p></header>
      <div class="split">
        <section class="panel stack">
          <h2>Vérifier une signature</h2>
          <label>Dossier JSON signé · 48 Mo maximum<input type="file" accept=".json" #signed (change)="verify(signed.files?.item(0));signed.value=''"></label>
          <p role="status">{{ verdict() }}</p>
          @if(verified()){<button (click)="replay()">Recalculer le classement des anomalies</button><p>{{ comparison() }}</p>}
          <small>ECDSA P-256 · clé temporaire de l’onglet. Comparez son empreinte par un canal indépendant. La signature seule ne certifie ni l’identité ni la validité scientifique.</small>
        </section>
        <section class="panel stack">
          <h2>Comparer un fichier</h2>
          <label>SHA-256 de référence<input #expected maxlength="64" (input)="reference.set(expected.value.trim().toLowerCase())"></label>
          <label>Fichier local · 64 Mio maximum<input #file type="file" (change)="digest(file.files?.item(0));file.value=''"></label>
          <code>{{ value() }}</code>
          @if(reference()&&value().length===64){<b>{{ value()===reference()?'Empreintes identiques':'Empreintes différentes' }}</b>}
        </section>
      </div>
      <div class="row between"><h2>Dossiers de calcul</h2><input type="search" aria-label="Filtrer" placeholder="Méthode ou source…" [value]="query()" #q (input)="query.set(q.value)"></div>
      @for(e of filtered();track e.id){
        <details class="panel" #details (toggle)="expand(e.id,details.open)"><summary>{{ stamp(e.at) }} · {{ e.domain }} · {{ e.title }} · {{ e.proof?'Signé':e.error?'Non signé':'Signature en cours' }}</summary>
          <div class="stack"><code>SHA-256 · {{ e.proof?.digest||'—' }}</code><code>Clé · {{ e.proof?.fingerprint||'—' }}</code>
            @if(opened().includes(e.id)){<pre>{{ preview(e.payload) }}</pre>}<small>Extrait de 6 000 caractères. L’export complet peut inclure vos données, fichiers texte et coordonnées privées.</small>
            <button [disabled]="!e.proof&&!e.error" (click)="db.export(e)">Exporter ce dossier</button>
          </div></details>
      } @empty {<p>Aucun dossier correspondant. Lancez une analyse, une coordination ou une simulation.</p>}
      <section class="panel stack"><div class="row between"><h2>Journal local</h2><button (click)="save()">Exporter le journal</button></div>
        @for(a of db.actions();track $index){<small>{{ stamp(a.at) }} · {{ a.domain }} · {{ a.action }}</small>}
      </section>
    </main>`,
  styles:['code,pre{overflow-wrap:anywhere;white-space:pre-wrap;color:#abeafa}pre{max-height:25rem;overflow:auto}summary{cursor:pointer}']
})
export class TrustComponent{
  readonly db=inject(Provenance);
  readonly query=signal(inject(ActivatedRoute).snapshot.queryParamMap.get('dossier')??'');readonly reference=signal('');readonly value=signal('');readonly verdict=signal('');
  readonly opened=signal<string[]>([]);
  expand(id:string,open:boolean){this.opened.update(ids=>open?[...ids,id]:ids.filter(i=>i!==id));}
  readonly filtered=computed(()=>{
    const q=this.query().trim().toLowerCase();
    return q?this.db.entries().filter(e=>e.payload.toLowerCase().includes(q)):this.db.entries();
  });
  stamp(t:number){return new Date(t).toISOString();}
  preview(s:string){return s.length>20000?s.slice(0,6000):JSON.stringify(JSON.parse(s),null,2).slice(0,6000);}
  save(){exportJson('lunaris-journal',this.db.actions());}
  private readonly engine=inject(DiscoveryEngine);
  readonly verified=signal<Record<string,unknown>|null>(null);
  readonly comparison=signal('');
  replay(){
    const packet=this.verified();
    if(!packet)return;
    try{
      const inputs=packet['inputs'],params=packet['parameters'];
      if(!record(inputs)||!record(params)||params['scale']!==0.6745||params['threshold']!==3.5)throw new Error();
      const original=inputs['originalCSV'],data=inputs['dataset'];
      if(!record(data)||typeof data['source']!=='string'||!Array.isArray(data['points'])||data['points'].length>20000)throw new Error();
      const result=()=>{
        if(data['unit']==='flux relatif'&&typeof original==='string'&&original.length<=2097152){
          return this.engine.analyze(this.engine.quality.parse(original,String(data['source'])));
        }
        if(data['unit']!=='Kp'||!Array.isArray(data['points']))throw new Error();
        const points=data['points'].map((p:unknown)=>{
          if(!record(p)||typeof p['time']!=='number'||!Number.isSafeInteger(p['time'])||typeof p['value']!=='number'||
            !Number.isFinite(p['value'])||p['value']<0||p['value']>9)throw new Error();
          return {time:p['time'],value:p['value']};
        });
        return this.engine.analyze(this.engine.quality.kp(points,0));
      };
      const r=result(),same=JSON.stringify({stats:r.stats,events:r.events})===JSON.stringify(packet['result'])&&
        JSON.stringify(r.input.points)===JSON.stringify(data['points']);
      this.comparison.set(same?'Série, statistiques et classement reproduits à l’identique.':'Écart de représentation ou de résultat à examiner.');
      this.db.log('Reproduction',this.comparison());
    }catch{this.comparison.set('Entrées incompatibles ou illisibles.');}
  }
  private check=0;private read=0;
  async verify(file?:File|null){
    if(!file)return;
    const id=++this.check;
    this.verified.set(null);this.comparison.set('');this.verdict.set('Vérification…');
    try{const {data,label}=await this.db.verify(file);if(id===this.check){this.verdict.set('Signature valide · '+label);if(data['revision']==='mad-1')this.verified.set(data);}}
    catch{if(id===this.check)this.verdict.set('Signature absente, invalide ou impossible à vérifier.');}
    this.db.log('Intégrité','Vérification locale d’un dossier');
  }
  async digest(file?:File|null){
    if(!file)return;
    const id=++this.read;this.value.set('');
    try{if(file.size>67108864)throw new Error();const value=await checksum(file);if(id===this.read)this.value.set(value);}
    catch{if(id===this.read)this.value.set('Calcul indisponible ou fichier trop volumineux.');}
  }
}

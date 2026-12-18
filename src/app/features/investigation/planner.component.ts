import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ObservationQualityEngine, targets } from '../../core/observation-planner.service';
import { minute,hour } from '../../core/config';
import { normalize } from '../../core/body-facts';
import { NetworkStore } from '../network/network';
import { Investigation } from './investigation';
import { Slot, Study } from './study';
import { output } from './protocol';

@Component({
  selector:'app-study-planner',imports:[RouterLink],styleUrl:'./research.css',
  template:`
    <div class="research-grid">
      <section class="panel stack">
        <p class="kicker">Planification · {{ net.site().city }}</p><h2>Prochaines 24 heures</h2>
        <p>{{ study().theories[0].needs }}</p>
        @if(!matches().length){<small>La cible n’est pas reconnue parmi les planètes et la Lune. Choisissez une cible ou préparez une campagne spécialisée.</small>}
        <div class="row">@for(t of bodies;track t.name){
          <button [attr.aria-pressed]="names().includes(t.name)" (click)="toggle(t.name)">{{ t.name }}</button>
        }</div>
        <label>Instrument disponible sur ce site<select #device (change)="instrument.set(device.value)">
          <option value="">Estimation sans matériel</option>
          @for(d of available();track d.id){<option [value]="d.id">{{ d.name }} · {{ d.profile }}</option>}
        </select></label>
        <div class="pair">
          <label>Durée en min<select #time (change)="duration.set(+time.value)">@for(n of [20,30,60,90];track n){<option>{{ n }}</option>}</select></label>
          <label>Hauteur minimale en degrés<input type="number" min="0" max="85" #min value="25" (input)="minimum.set(min.valueAsNumber)"></label>
        </div>
        <label>Nuages au maximum en % si connus<input type="number" min="0" max="100" #max value="75" (input)="limit.set(max.valueAsNumber)"></label>
        <button (click)="weather()">Actualiser Open-Meteo ↗</button>
        <small>{{ fresh()?'Prévisions chargées depuis moins de trois heures.':'Sans prévision récente. Les nuages inconnus ne sont pas filtrés.' }}</small>
        <small>Positions à pas de dix minutes. Seuils de nuit et de hauteur des préférences également appliqués. Score moyen de hauteur, lumière lunaire et couverture disponible. Comparer avec prudence les scores sans météo.</small>
        <label>Information recherchée et compatibilité du matériel<textarea rows="3" #info maxlength="500" [value]="goal()"></textarea></label>
        <a routerLink="/coordination">Coordination multisite →</a>
      </section>
      <section class="panel stack">
        <h2>Fenêtres prioritaires</h2>
        <small>Deux créneaux disjoints par cible au plus. La disponibilité de l’instrument est vérifiée localement. L’adéquation du capteur reste à confirmer.</small>
        @for(slot of windows();track $index){
          <article class="note stack"><div class="row between"><h3>{{ slot.target }} · {{ date(slot.at) }}</h3><span class="tag">{{ slot.score }} / 100</span></div>
            <p>{{ slot.minutes }} min · altitude minimale {{ slot.alt.toFixed(1) }}° · nuages {{ slot.cloud===null?'incomplets ou inconnus':slot.cloud+' % max' }}</p>
            <button [disabled]="engine.locked()" (click)="add(slot,info.value)">Ajouter au programme local</button>
          </article>
        }@empty{<p>Aucune fenêtre calculée pour ces contraintes et cette sélection.</p>}
        <h2>Programme de recherche</h2>
        @for(slot of study().slots;track $index){<article class="rule">
          <b>{{ slot.target }} · {{ date(slot.at) }} · {{ slot.minutes }} min</b>
          <p>{{ slot.site }} · {{ slot.device }} · {{ slot.note }}</p><small>{{ slot.at<=now()?'Créneau passé ou commencé':'Proposition locale' }} · sans réservation ni commande instrumentale</small>
        </article>}@empty{<p>Le programme est vide.</p>}
      </section>
    </div>`
})
export class PlannerComponent{
  readonly study=input.required<Study>();readonly engine=inject(Investigation);
  readonly net=inject(NetworkStore);private readonly quality=inject(ObservationQualityEngine);
  readonly bodies=targets;readonly now=this.net.planner.time.minute;readonly feed=this.net.planner.feeds.forecast;
  readonly fresh=computed(()=>this.feed.status()==='ready'&&Math.abs(this.now()-this.feed.fetched())<3*hour);
  readonly available=computed(()=>this.net.here().filter(d=>d.status==='Disponible'));
  readonly matches=computed(()=>targets.filter(t=>normalize(this.study().question+' '+this.study().object?.name).includes(normalize(t.name))).map(t=>t.name));
  private readonly initialNames=computed(()=>this.matches().join('|'));
  readonly names=linkedSignal<string[]>(()=>this.initialNames().split('|').filter(Boolean));
  readonly instrument=signal('');readonly duration=signal(20);readonly minimum=signal(25);readonly limit=signal(75);
  readonly goal=computed(()=>{const ch=output(this.study().protocol);return 'Évaluer la possibilité de mesurer '+ch.name+' ('+ch.yUnit+') et documenter les incertitudes.';});
  readonly windows=computed(()=>{
    const all:Slot[]=[],m=this.duration(),id=this.instrument(),d=this.available().find(v=>v.id===id);
    if(id&&!d||!(this.minimum()>=0&&this.minimum()<=85&&this.limit()>=0&&this.limit()<=100))return [];
    const forecast=this.fresh()?this.feed.data():null;
    for(const t of targets.filter(b=>this.names().includes(b.name))){
      const times=this.net.planner.visibility.slots(t.id),candidates:Slot[]=[];
      for(let k=0;k+m/10<times.length;k++){
        const at=times[k].time,seq=times.slice(k,k+1+m/10);
        if(at<=this.now()||seq.at(-1)!.time!==at+m*minute||seq.some(v=>v.altitude<this.minimum())||id&&this.net.reserved(id,at,m))continue;
        const clouds=seq.map(v=>forecast?.find(f=>Math.abs(f.instant-v.time)<=hour/2)?.value.cloud??null);
        if(clouds.some(v=>v!==null&&v>this.limit()))continue;
        const scores=seq.map((v,i)=>this.quality.score(t.id,v.altitude,v.moon,v.light,clouds[i],null).score);
        candidates.push({at,target:t.name,minutes:m,site:this.net.site().city,device:d?d.name+' · '+d.profile:'Sans matériel',deviceId:id,
          alt:Math.min(...seq.map(v=>v.altitude)),score:Math.round(scores.reduce((a,b)=>a+b)/scores.length),
          cloud:clouds.includes(null)?null:Math.max(...clouds.map(v=>v!)),forecast:forecast?this.feed.fetched():null,created:Date.now(),note:''});
      }
      const first=candidates.sort((a,b)=>b.score-a.score)[0];
      if(first){all.push(first);const alt=candidates.find(v=>Math.abs(v.at-first.at)>=m*minute);if(alt)all.push(alt);}
    }
    return all.sort((a,b)=>b.score-a.score);
  });
  date(t:number){return new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';}
  toggle(name:string){this.names.update(l=>l.includes(name)?l.filter(n=>n!==name):[...l,name]);}
  weather(){if(window.confirm('Envoyer les coordonnées du site sélectionné à Open-Meteo ?'))this.net.planner.feeds.refresh();}
  add(slot:Slot,note:string){
    const s=this.study();
    if(!note.trim()||slot.at<=Date.now()||s.slots.some(v=>v.deviceId===slot.deviceId&&v.at<slot.at+slot.minutes*minute&&slot.at<v.at+v.minutes*minute)){
      this.engine.message.set('Précisez le but et choisissez une fenêtre future sans conflit dans ce programme.');return;
    }
    void this.engine.addSlot(s,{...slot,note:note.trim()});
  }
}

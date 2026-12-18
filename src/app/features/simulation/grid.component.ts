import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { modes, assumptions } from './models';
import { Grid } from './grid';
@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Universal Simulation Grid · {{ db.pool.limit }} worker(s) partagé(s)</p><h1>Expériences orbitales</h1>
        <p>{{ assumptions }} Paramètres initiaux illustratifs, sans valeur prédictive pour une mission réelle.</p></header>
      <form class="panel stack" (submit)="$event.preventDefault();db.enqueue({name:name.value,model:model(),near:near.valueAsNumber,far:far.valueAsNumber,mass:model()==='Terre'?1:mass.valueAsNumber,steps:steps.valueAsNumber})">
        <div class="row">@for(m of modes;track m){<button type="button" [attr.aria-pressed]="model()===m" (click)="model.set(m)">{{ m }}</button>}</div>
        @let earth=model()==='Terre';
        <small>{{ earth?'Orbite géocentrique · distances au centre, 6 379 à 10⁷ km.':model()==='Binaire'?'Orbite relative des deux étoiles · masse totale.':model()==='Transfert'?'Demi-ellipse sortante entre deux rayons héliocentriques.':'Orbite et variation du flux incident autour d’une étoile.' }}
          {{ earth?'':'Distances de 0,001 à 10 000 ua.' }} Rapport maximal 100.</small>
        <div class="grid">
          <label>Scénario<input #name required value="Étude orbitale" maxlength="80"></label>
          <label>Péricentre ({{ earth?'km':'ua' }})<input type="number" step="any" required #near [value]="earth?6800:1"></label>
          <label>Apocentre ({{ earth?'km':'ua' }})<input type="number" step="any" required #far [value]="earth?12000:1.5"></label>
          <label>Masse (M☉)<input #mass [disabled]="earth" type="number" step="any" min=".01" max="200" value="1" required></label>
          <label>Pas de temps<input type="number" #steps required value="10000" min="100" max="100000"></label>
        </div>
        <div class="row"><button class="primary">Calculer</button><a routerLink="/provenance">Dossiers signés →</a><a routerLink="/conception">Transferts →</a>
          <label>Recalculer un export JSON<input type="file" accept=".json" #file (change)="db.replay(file.files?.item(0));file.value=''"></label></div>
        <small role="status">{{ db.message() }} {{ db.running() }} en cours. Les résultats importés sont ignorés.</small>
      </form>
      <div class="split">
        <section class="panel stack"><h2>Scénarios de l’onglet</h2>
          @for(j of db.jobs();track j.id){
            <div class="rule stack">
              <b>{{ j.spec.name }} · {{ j.spec.model }} · {{ j.status }}</b>
              <small>{{ stamp(j.at) }} · {{ j.spec.near }} → {{ j.spec.far }} {{ j.spec.model==='Terre'?'km':'ua' }}</small>
              @if(j.result;as r){
                <p>{{ (r.seconds/3600).toFixed(2) }} h · e {{ r.e.toFixed(4) }} · vitesse initiale {{ r.rows[0].speedKmS.toPrecision(5) }} km/s</p>
                @if(j.spec.model==='Planète'){<small>Flux à l’apocentre · {{ (100*j.spec.near*j.spec.near/j.spec.far/j.spec.far).toFixed(2) }} % du maximum</small>}
                <div class="row"><button (click)="toggle(j.id)" [attr.aria-pressed]="ids().includes(j.id)">Comparer</button>
                  <button (click)="db.save(j)">Exporter</button></div>
              }@else if(j.status==='Échec'||j.status==='Annulé'){<button (click)="db.enqueue(j.spec)">Réessayer</button>}
              @else {<progress max="100" [value]="j.progress"></progress><button (click)="db.pool.cancel(j.id)">Annuler</button>}
            </div>
          } @empty {<p>Aucun calcul lancé.</p>}
        </section>
        <section class="panel stack"><h2>Trajectoires comparées</h2>
          <svg viewBox="-125 -125 250 250" role="img" aria-label="Orbites dans leur plan, échelle commune">
            <path d="M-120 0H120M0 -120V120" stroke="#97c7ff38"/><circle r="3" fill="#ffcd79"/>
            @for(c of curves();track c.id){<polyline [attr.points]="c.line" fill="none" [attr.stroke]="c.color" stroke-width="1.2"/>}
          </svg>
          @for(c of curves();track c.id){<small [style.color]="c.color">{{ c.label }}</small>}
          <small>Jusqu’à trois tracés à la même échelle en km, centrés sur le foyer. 501 points au plus par courbe. Les durées correspondent à une orbite ou à un demi-transfert.</small>
        </section>
      </div>
    </main>`,
  styles:['svg{width:100%;background:radial-gradient(#20306466,#040a19);border-radius:20px}.panel{align-content:start}']
})
export class GridComponent{
  readonly db=inject(Grid);readonly modes=modes;readonly assumptions=assumptions;
  readonly model=signal<typeof modes[number]>('Terre');readonly ids=signal<string[]>([]);
  readonly curves=computed(()=>{
    const all=this.db.jobs().filter(j=>j.result);
    const picks=all.filter(j=>this.ids().includes(j.id)),selected=picks.length?picks:all.slice(0,1);
    const max=Math.max(1,...selected.map(j=>j.result!.a*(1+j.result!.e)));
    return selected.map((j,i)=>({id:j.id,color:['#76e6ff','#d59bff','#72ffd9'][i],label:j.spec.name+' · '+j.spec.model+' · a '+j.result!.a.toPrecision(5)+' km',
      line:j.result!.rows.map(p=>[p.xKm*116/max,-p.yKm*116/max].join(',')).join(' ')}));
  });
  toggle(id:string){this.ids.update(ids=>ids.includes(id)?ids.filter(v=>v!==id):[id,...ids].slice(0,3));}
  stamp(at:number){return new Date(at).toISOString();}
}

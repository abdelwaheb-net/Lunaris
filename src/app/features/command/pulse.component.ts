import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { Orchestrator } from '../agents/orchestrator';
import { Candidates } from '../discovery/candidates';
import { Grid } from '../simulation/grid';
import { InstrumentTelemetry } from '../network/network';
import { Provenance } from '../../core/provenance';
import { registry, SyncLedger, Outcome } from '../../core/registry';
import { MissionControlService, missions } from '../missions/missions.service';

@Component({
  selector:'app-pulse',imports:[RouterLink],
  template:`
    <section class="pulse stack">
      <div class="row between"><p class="kicker">Activité de cet onglet · {{ stamp(bridgeClock.now()) }}</p>
        <div class="row"><a routerLink="/federation">Fédération →</a><a routerLink="/coordination">Coordonner une observation →</a></div>
      </div>
      <div class="tiles">
        @for(tile of tiles();track tile.link){
          <a [routerLink]="tile.link" class="tile"><span>{{ tile.title }}</span>
            <strong>{{ tile.value }}</strong><small>{{ tile.detail }}</small></a>
        }
      </div>
      <div class="row between">
        <a routerLink="/reseau">Pont instrumental · {{ bridge.status() }}
          @if(bridge.reading.data();as r){ · {{ stamp(r.observed) }} }</a>
        <a routerLink="/echange" [class.warm]="errors()">{{ errors() }} flux en erreur · {{ ledger.history().length }} lectures</a>
      </div>
      @if(audit.actions()[0];as recent){<div class="row between"><span>{{ recent.domain }} · {{ recent.action }}</span>
        <a routerLink="/provenance">{{ stamp(recent.at) }} · journal →</a></div>}
      @if(ledger.history().length){
        <div class="traffic" aria-label="Historique des 24 dernières lectures">
          @for(row of ledger.history().slice(0,24).reverse();track row){
            <a routerLink="/echange" [queryParams]="{source:row.channel}" [class.failed]="row.state==='error'" [class.empty]="row.state==='empty'"
              [attr.aria-label]="hint(row.channel,row.time,row.state)" [title]="hint(row.channel,row.time,row.state)"
              [style.height.px]="height(row.elapsed)"></a>}
        </div>
        <small>Durée des lectures, échelle logarithmique · cyan réussi, gris vide, rose erreur · détails au survol</small>
      }
    </section>`,
  styles:[`
    .pulse{position:relative;padding:clamp(14px,2vw,26px);border:1px solid #7baaff42;border-radius:22px;background:
      radial-gradient(ellipse at 95% 5%,#58329a52,transparent 60%),linear-gradient(135deg,#102b41,#090f22);overflow-wrap:anywhere}
    .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr));gap:10px}
    .tile{display:grid;gap:10px;padding:15px;border:1px solid #a7d2ff2b;border-radius:14px;background:#04081e70;color:#b7d1ed;transition:border-color .2s,background .2s}
    .tile:hover,.tile:focus-visible{border-color:#6fdefd;background:#162749;text-decoration:none}
    strong{font-size:clamp(21px,2vw,30px);line-height:1.12;font-weight:550;color:#8eedff}
    .tile:nth-child(even) strong{color:#cebaff}.traffic{height:35px;display:flex;align-items:end;gap:5px}
    .traffic a{background:#68d8ef;flex:1;max-width:40px;border-radius:4px;min-width:3px}
    .traffic a.failed{background:#f990ae}.traffic a.empty{background:#98a3ba}.traffic a:focus-visible{outline:2px solid white}
  `]
})
export class PulseComponent{
  readonly bridgeClock=inject(AstronomicalTimeService);
  readonly audit=inject(Provenance);readonly ledger=inject(SyncLedger);readonly bridge=inject(InstrumentTelemetry);
  private readonly ai=inject(Orchestrator);private readonly grid=inject(Grid);
  private readonly candidates=inject(Candidates);private readonly events=this.candidates.stream;
  private readonly mission=inject(MissionControlService);
  readonly errors=computed(()=>Object.values(this.ledger.latest()).filter(s=>s?.state==='error').length);
  readonly tiles=computed(()=>[
    {link:'/agents',title:'Agent actif',value:this.ai.active()||'Aucun',detail:this.ai.queue().length+' en file · '+this.ai.history().length+' revues'},
    {link:'/decouverte',title:'À examiner',value:this.candidates.pending().length,detail:this.candidates.watching()?'Veille autorisée':'Veille suspendue'},
    {link:'/evenements',title:'Signalements',value:this.events.rows().length,detail:'Archives incluses · '+this.events.updates()+' changements'},
    {link:'/simulations',title:'Calculs orbitaux',value:this.grid.running(),detail:this.grid.jobs().length+' scénarios en mémoire'},
    {link:'/missions',title:'Fiches de mission',value:missions.length,detail:this.mission.selected().name}
  ]);
  stamp(t:number){return new Date(t).toISOString().slice(0,19).replace('T',' ')+' UTC';}
  height(ms:number){return Math.min(35,5+Math.log1p(ms)*3);}
  hint(channel:string,t:number,state:Outcome){
    return [registry.find(row=>row[0]===channel)?.[2],this.stamp(t),this.ledger.labels[state]].join(' · ');
  }
}

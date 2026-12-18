import { Component, computed, inject } from '@angular/core';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { EarthMapComponent } from '../../shared/earth-map.component';
import { FeedStatusComponent } from '../../shared/feed-status.component';
import { Environment } from './environment';
import { minute } from '../../core/config';

@Component({
  selector:'app-environment',imports:[EarthMapComponent,FeedStatusComponent],
  template:`
    <div class="stack">
      <div class="grid">
        @for(series of plots();track series.key){
          <article class="panel stack">
            <span class="kicker">Mesures · NOAA RTSW</span><h2>{{ series.title }}</h2>
            <app-feed-status [status]="series.state" (retry)="data.read(series.key)"/>
            @if(series.last;as v){
              <b class="metric">{{ v.value }} {{ series.unit }}</b>
              <small>{{ v.source }} · {{ time.format(v.time,'stamp') }} · indicateur de qualité 0</small>
              @if(series.old){<p class="warm">Mesure de plus de 30 min. État actuel inconnu.</p>}
              <svg viewBox="0 0 620 110" role="img" [attr.aria-label]="series.title+' de '+series.min+' à '+series.max+' '+series.unit">
                @for(y of [8,55,102];track y){<path [attr.d]="'M0 '+y+'H620'" stroke="#9abefa33"/>}
                <path [attr.d]="series.path" stroke-width="1.8" fill="none" [attr.stroke]="series.key==='mag'?'#c89bff':'#70e5e9'"/>
              </svg>
              <small>{{ time.format(series.first,'stamp') }} → {{ time.format(v.time,'stamp') }} · {{ series.min }} à {{ series.max }} {{ series.unit }}</small>
            }
          </article>
        }
      </div>
      <article class="panel stack">
        <div class="row between"><h2>Aurores · prévision OVATION</h2>
          <a href="https://www.swpc.noaa.gov/products/aurora-30-minute-forecast" target="_blank" rel="noopener">NOAA SWPC ↗</a></div>
        <app-feed-status [status]="data.field.status()" (retry)="data.aurora()"/>
        @if(data.field.data();as f){
          <p>Observation {{ time.format(f.observed,'stamp') }} · échéance {{ time.format(f.instant,'stamp') }} · grille échantillonnée, visibilité locale incertaine.</p>
          @if(f.instant<time.now()){<small class="warm">Prévision échue, affichée pour consultation.</small>}
          <app-earth-map [points]="f.points" [night]="true" [focus]="north"/>
        }
        <details><summary>Magnétosphère, satellites et radio</summary>
          <p>Un champ interplanétaire durablement orienté vers le sud (Bz GSM négatif) favorise les échanges d’énergie avec la magnétosphère. L’activité géomagnétique peut accroître la traînée en orbite basse. Les éruptions peuvent perturber la radio HF du côté éclairé. Ces mesures ne prédisent pas la qualité d’un lien particulier.</p>
          <div class="row"><a href="https://www.swpc.noaa.gov/products/real-time-solar-wind" target="_blank" rel="noopener">Instruments et mesures ↗</a>
          <a href="https://www.swpc.noaa.gov/noaa-scales-explanation" target="_blank" rel="noopener">Échelles officielles G, S et R ↗</a></div>
        </details>
      </article>
    </div>`,
  styles:[`svg{width:100%;background:#061125;border-radius:12px}`]
})
export class EnvironmentComponent{
  readonly data=inject(Environment);
  readonly time=inject(AstronomicalTimeService);
  readonly north:[number,number]=[54,0];
  readonly plots=computed(()=>(['wind','mag'] as const).map(key=>{
    const r=this.data[key],points=r.data()??[],first=points[0]?.time,last=points.at(-1);
    const values=points.map(p=>p.value),min=Math.min(...values),max=Math.max(...values);
    const duration=last?Math.max(minute,last.time-first):minute;
    const path=points.map((p,i)=>(i&&p.time-points[i-1].time<=2*minute?'L':'M')+((p.time-first)*620/duration).toFixed(1)+' '+
      (min===max?55:102-(p.value-min)*94/(max-min)).toFixed(1)).join(' ');
    return {key,first,last,path,min,max,state:r.status(),old:last&&this.time.minute()-last.time>30*minute,
      title:key==='wind'?'Vitesse des protons':'Champ interplanétaire · Bz GSM',unit:key==='wind'?'km/s':'nT'};
  }));
}

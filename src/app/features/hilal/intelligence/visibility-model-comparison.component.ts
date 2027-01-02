import { Component, inject, input } from '@angular/core';
import { HilalIntelligenceService } from './hilal-intelligence.service';
import { sensitivityDeg } from './visibility-comparison.service';

@Component({
  selector:'app-visibility-model-comparison',styleUrl:'./intelligence.css',
  template:`
  @let a=engine.current();
  @let e=a.evening;
  @let status=engine.assessment();
  <section class="panel stack">
    <div class="row between">
      <h2>{{l('Compare models')}}</h2>
      <span>{{l('Confidence indicator')}} · {{l(status.confidence)}}</span>
    </div>
    @if(status.split){<p class="warm">{{l('Models disagree on visibility conditions.')}}</p>}
    @if(status.thresholdSplit){<p class="warm">{{l('Istanbul differs on visibility.')}}</p>}
    @if(status.close.length){<p class="warm">{{l('Near a boundary')}} · {{status.close.join(' / ')}}</p>}
    <small>{{l('Model agreement')}} · Yallop / Odeh / SAAO · {{l('Models available')}} {{status.compared}} / 3</small>
    <small>Istanbul 1978 · {{l('Local threshold')}} · {{l('Agreement is not a probability.')}}</small>
    <div class="table" tabindex="0" role="region" [attr.aria-label]="l('Compare models')">
      <table>
        <thead><tr><th>{{ui.model}}</th><th>{{l('Visibility')}}</th><th>{{l('Local time')}} · <bdi>{{a.site.timezone}}</bdi></th>
          <th>{{l('Inputs and thresholds')}}</th><th>{{l('Boundary distance')}}</th></tr></thead>
        <tbody>
          @for(row of status.rows;track row.model){
            <tr [class.chosen]="row.model===h.model()">
              <th scope="row">
                @if(printable()){<bdi>{{row.model}}</bdi>}@else{
                  <button (click)="h.select(row.model)" [attr.aria-pressed]="row.model===h.model()">{{row.model}}</button>
                }
                <a [href]="row.source" target="_blank" rel="noopener noreferrer">{{l('Source')}} ↗</a>
              </th>
              <td><b [attr.data-zone]="h.zone(row.verdict.rating)">{{engine.comparison.result(e,row.model)}}</b>
                @if(row.model!=='Istanbul'||!row.margin){<small>{{h.explanation(row.model,e)}}</small>}</td>
              <td><bdi>{{engine.clock(a,row.at)}}</bdi><small>{{row.model==='Odeh'||row.model==='Yallop'?l('Suggested time'):ui.sunset}}</small></td>
              <td>@for(field of engine.comparison.inputs(e,row.model);track $index){
                <bdi dir="ltr">{{field}}</bdi><br>
              }@empty{—}</td>
              <td>@if(row.margin;as b){
                <bdi dir="ltr" [class.warm]="row.sensitive">Δ{{b.variable}} {{ui.angle(b.delta,5)}}</bdi>
                <small dir="ltr">{{row.model==='Yallop'?'q':row.model==='Odeh'?'V':b.variable}} = {{ui.number(b.threshold,5)}}{{row.model==='Yallop'||row.model==='Odeh'?'':'°'}}</small>
              }@else{—}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <small>{{l('Near a boundary')}} · <bdi dir="ltr">|Δ| ≤ {{ui.angle(step,1)}}</bdi> · {{l('Sensitivity only')}} · {{l('Rounding is not accuracy.')}}</small>
    <small dir="ltr">ΔARCVᵍ = 10(q − q₀)° · ΔARCVᵗ = (V − V₀)° · ΔDALT = DALT − DALT₀ · ΔIstanbul = min(ARCLᵍ − 8°, h☾ − 5°)</small>
    <small>{{l('Methods use different times, perspectives and thresholds. They assume an open horizon. Haze, terrain and observer experience can change the outcome.')}}</small>
    @if(printable()||h.level()==='expert'){
      <div class="formula">
        <p dir="ltr">P(w) = −6.3226w + 0.7319w² − 0.1018w³</p>
        <p dir="ltr">Yallop · q = (ARCVᵍ − 11.8371 − P(W′)) / 10 · A &gt; 0.216 · B &gt; −0.014 · C &gt; −0.160 · D &gt; −0.232 · E &gt; −0.293 · F ≤ −0.293</p>
        <small>{{l('First matching limit from A to F. A and B unaided, C may need optics, D requires optics, E and F below detection limits.')}}</small>
        <p dir="ltr">Odeh · V = ARCVᵗ − 7.1651 − P(W) · A ≥ 5.65 · B ≥ 2 · C ≥ −0.96 · D &lt; −0.96</p>
        <small>{{l('First matching limit. A unaided, B may need optics, C optics only, D below threshold.')}}</small>
        <p>SAAO · {{l('Apparent lower limb with refraction. Thresholds interpolated for azimuth gaps of 0°–21°. Below the first, no detection. Between them, optical aid. Above, unaided sighting feasible.')}}</p>
        <p>Istanbul · {{l('Local application after conjunction. We use geocentric elongation and apparent topocentric altitude of the lunar centre. Both thresholds must be met. No global calendar decision.')}}</p>
      </div>
    }
  </section>`
})
export class VisibilityModelComparisonComponent{
  readonly engine=inject(HilalIntelligenceService);
  readonly ui=this.engine.ui;readonly h=this.engine.h;readonly l=this.ui.label;
  readonly step=sensitivityDeg;readonly printable=input(false);
}

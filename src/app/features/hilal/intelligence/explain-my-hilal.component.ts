import { Component, inject, input } from '@angular/core';
import { HilalExplanationService } from './hilal-explanation.service';
import { ScientificReportService } from './scientific-report.service';

@Component({
  selector:'app-explain-my-hilal',styleUrl:'./intelligence.css',
  template:`
    @let story=explain.story();
    @let data=report.report();
    <section class="panel stack">
      <div class="row between"><h2>{{l('Explain My Hilal')}}</h2>
        <bdi>{{data.a.model}} · {{l(report.forecast.modes[data.a.mode])}}</bdi>
      </div>
      <strong>{{story.conclusion}}</strong>
      <div class="pair">
        <div class="factor">
          <b>{{l('Favorable factors')}}</b>
          @for(line of story.positive;track $index){<p>{{line}}</p>}@empty{<p>—</p>}
        </div>
        <div class="factor caution">
          <b>{{l('Limiting factors')}}</b>
          @for(line of story.negative;track $index){<p>{{line}}</p>}@empty{<p>—</p>}
        </div>
      </div>
      @if(story.context.length){<div class="row">@for(line of story.context;track $index){<span>{{line}}</span>}</div>}
      @if(story.advice){<p>{{story.advice}}</p>}
      @if(data.a.mode!==0){<small class="warm">{{l('Wait for the Sun to disappear completely.')}} {{l('Never aim binoculars or a telescope at the Sun.')}}</small>}
      @if(data.a.level==='expert'||full()){
        <div class="table"><table>
          <thead><tr><th>{{l('Inputs and thresholds')}}</th><th>{{ui.sunset}}</th><th>{{l('Suggested time')}}</th></tr></thead>
          <tbody>@for(line of data.dusk;track $index){
            <tr><th scope="row"><bdi>{{line[0]}}</bdi></th><td><bdi>{{line[1]}}</bdi></td><td><bdi>{{data.best[$index][1]}}</bdi></td></tr>
          }</tbody>
        </table></div>
        <small>ᵍ {{l('Geocentric')}} · ᵗ {{l('Topocentric')}} · h₀, ARCV, ARCLᵍ, ARCLᵗ · {{l('Without refraction')}} · h, DALT · {{l('apparent')}}</small>
        <small>{{l('Sunset + 4/9 of the setting interval. Airless angles.')}} · {{l('Rounding is not accuracy.')}}</small>
      }
      <small>{{l('Uncertainty')}} · {{l('Weather excluded')}}</small>
    </section>`
})
export class ExplainMyHilalComponent{
  readonly full=input(false);readonly explain=inject(HilalExplanationService);
  readonly report=inject(ScientificReportService);readonly ui=this.report.ui;readonly l=this.ui.label;
}

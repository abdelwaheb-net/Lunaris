import { Component, inject } from '@angular/core';
import { ExpertiseSelectorComponent } from '../../../shared/expertise-selector.component';
import { HilalCameraService } from './hilal-camera.service';
import { recipes } from './exposure-simulation.service';

@Component({
  selector:'app-astrophotography-guide',imports:[ExpertiseSelectorComponent],styleUrl:'./camera.css',
  template:`
    <section class="tray">
      <div class="row spread">
        <h2>{{l('Observing guide')}} · {{l('Photography')}}</h2>
        <app-expertise-selector/>
      </div>
      <p class="warn">{{l('Sun caution')}} {{l('Wait for the Sun to disappear completely.')}}
        <a href="https://science.nasa.gov/eclipses/safety/" target="_blank" rel="noopener noreferrer">NASA ↗</a>
      </p>
      <details open>
        <summary>01 · {{l('Lens')}} / {{l('Focus')}}</summary>
        <p>{{l('Setup tip')}}</p>
        <div class="row">
          <button (click)="cam.configs.lens({focus:0})">{{l('Focus')}} · ∞</button>
          <button (click)="cam.follow()">◎ {{l('Moon')}}</button>
          <button (click)="cam.guide.set(!cam.guide())">{{l('Reference lines')}}</button>
        </div>
      </details>
      <details open>
        <summary>02 · ISO / {{l('Shutter speed')}} / {{l('Aperture')}}</summary>
        <p>{{l('Exposure tip')}}</p>
        <div class="row">@for(item of recipes;track item.label){
          <button (click)="cam.preset($index)">{{l(item.label)}}</button>
        }</div>
      </details>
      @if(cam.h.level()!=='beginner'){
        <details open>
          <summary>03 · {{l('Motion blur')}} / {{l('Sampling')}}</summary>
          <p>{{l('Tripod note')}} {{l('Sampling note')}}</p>
          @if(cam.shot();as a){
            <small>ω ≈ {{ui.number(cam.planner.speed(),2,' ″/s')}} · t₁ ≈ {{ui.number(a.effect.limit,5,' s')}} · {{ui.number(a.effect.trail,3,' px')}}</small>
          }
        </details>
      }
      @if(cam.h.level()==='expert'){
        <details open>
          <summary>04 · Rayleigh / Airy / EV₁₀₀</summary>
          <p dir="ltr">FOV = 2 atan(d / 2f) · θ = 1.22 λ / D · Ø Airy = 2.44 λ N · λ = 550 nm</p>
          <p dir="ltr">EV₁₀₀ = log₂(N² / t) − log₂(ISO / 100) · ΔEV = 10 − EV₁₀₀ + EV±</p>
          <small>{{l('Resolution warning')}} {{l('Simulation only')}}</small>
        </details>
      }
    </section>`
})
export class AstrophotographyGuideComponent{
  readonly cam=inject(HilalCameraService);readonly ui=this.cam.ui;readonly l=this.cam.l;readonly recipes=recipes;
}

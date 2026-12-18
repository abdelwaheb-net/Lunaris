import { Component, computed, inject, input } from '@angular/core';
import { Body } from 'astronomy-engine';
import { RouterLink } from '@angular/router';
import { radii } from '../../core/body-facts';
import { ObservationPlanner,targets } from '../../core/observation-planner.service';
import { PlanetaryCalculationsService } from '../../core/planetary-calculations.service';
import { PreferencesService } from '../../core/preferences.service';
@Component({
  selector:'app-framing',imports:[RouterLink],
  template:`
    @if(frame();as f){
      <div class="split panel">
        <svg viewBox="-180 -120 360 240" role="img" aria-label="Cadrage angulaire sur un capteur au format trois sur deux">
          <rect x="-180" y="-120" width="360" height="240" fill="#050b1d"/>
          <circle [attr.r]="f.radius" fill="#ccbfe3"/>
          <path d="M-60 -120V120M60 -120V120M-180 -40H180M-180 40H180M-12 0H12M0 -12V12" stroke="#9bbbe670" fill="none"/>
        </svg>
        <article>
          <h2>{{ f.name }} · Cadrage théorique</h2>
          <p>Champ {{ f.horizontal.toFixed(3) }}° × {{ f.vertical.toFixed(3) }}°</p>
          <p>Diamètre apparent {{ f.arc.toFixed(1) }}″ · {{ (100*f.radius/180).toPrecision(3) }} % de la largeur</p>
          <p>{{ f.radius>120?'Réduisez la focale pour inclure tout le disque.':f.radius<1?'Objet très petit dans le champ. Une focale plus longue augmente sa taille sur le capteur.':'Le disque tient dans le cadre centré.' }}</p>
          <small>Instant {{ plan.time.format(f.instant,'stamp') }} · capteur 36 × 24 mm divisé par le facteur de recadrage. Projection rectilinéaire, sans les anneaux.</small>
          @if(f.best;as slot){<p>Créneau suggéré · {{ slot.score }}/100 · {{ slot.forecast?.value?.cloud!=null?'avec nuages prévus':'sans prévision de nuages' }}</p>}
          <a routerLink="/conditions" (click)="plan.target.set(f.body)">Planifier et consulter la météo →</a>
        </article>
      </div>
    }`,
  styles:['svg{display:block;width:100%;max-height:280px;border-radius:12px;overflow:hidden}']
})
export class FramingComponent {
  readonly target=input.required<Body>();
  readonly plan=inject(ObservationPlanner);
  private readonly prefs=inject(PreferencesService);
  private readonly calc=inject(PlanetaryCalculationsService);
  readonly frame=computed(()=>{
    const body=this.target(),name=targets.find(t=>t.id===body)?.name;
    if(!name)return null;
    const best=this.plan.target()===body ? this.plan.best():undefined;
    const instant=best?.time??this.plan.time.minute();
    const {focal,crop}=this.prefs.value();
    const angle=Math.asin(radii[name]/this.calc.coordinates(body,instant).distance);
    const field=(mm:number)=>2*Math.atan(mm/(2*crop*focal))*180/Math.PI;
    return {body,name,best,instant,horizontal:field(36),vertical:field(24),arc:angle*360*3600/Math.PI,
      radius:10*crop*focal*Math.tan(angle)};
  });
}

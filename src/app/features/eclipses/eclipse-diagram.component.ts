import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { Eclipse } from '../../core/eclipse-calculations.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { EclipseViewService } from './eclipses.service';

@Component({
  selector:'app-eclipse-diagram',providers:[EclipseViewService],
  template:`
    @let event=phenomenon();
    <article class="panel">
            <h2>{{ event.title }} · {{ time.format(instant(),'stamp') }}</h2>
            @let shape=diagram();
            <svg viewBox="-155 -115 310 230" class="chart" aria-label="Projection géométrique des disques">
              @if (!event.solar) {<circle r="72" fill="#785d77" opacity=".4"/>}
              <circle [attr.r]="shape.primary" [attr.fill]="event.solar?'#ffca62':'#6b3747'"/>
              <circle [attr.cx]="shape.x" [attr.cy]="shape.y" [attr.r]="shape.r" [attr.fill]="event.solar?'#111935':'#e5edff'" [attr.opacity]="event.solar?1:.62" stroke="#8996b6"/>
            </svg>
            <input type="range" #cursor [min]="event.start" [max]="event.end" [value]="instant()" aria-label="Progression de l’éclipse" (input)="seek(cursor.valueAsNumber)"/>
            <div class="row between"><button (click)="seek(event.peak)">Maximum</button>
              <small>{{ shape.above?'Au-dessus de l’horizon':'Sous l’horizon local' }}</small></div>
            <small>{{ event.solar?'La Lune devant le Soleil depuis le site.':'La Lune traverse la pénombre et l’ombre terrestres, vues du centre de la Terre.' }} Schéma approché.</small>
          </article>`,
  styles:['input{width:100%}.chart{max-height:215px;overflow:hidden!important}:host{display:block;min-width:0}']
})
export class EclipseDiagramComponent {
  readonly time=inject(AstronomicalTimeService);
  readonly phenomenon=input.required<Eclipse>();
  readonly position=input<number|null>(null);
  readonly changeTime=output<number>();
  private readonly view=inject(EclipseViewService);
  private readonly local=linkedSignal(()=>this.phenomenon().peak);
  readonly instant=computed(()=>this.position()??this.local());
  readonly diagram=computed(()=>this.view.diagram(this.phenomenon(),this.instant(),this.time.place()));
  seek(ms:number){this.local.set(ms);this.changeTime.emit(ms);}
}

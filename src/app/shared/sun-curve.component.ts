import { Component, computed, inject } from '@angular/core';
import { EphemerisService } from '../core/luminaries.service';

@Component({
  selector: 'app-sun-curve',
  template: `
    <div class="top"><b>Altitude solaire</b><span>{{ core.sky().sun.altitude.toFixed(1) }}° · {{ core.time.format(core.time.minute()) }}</span></div>
    <svg viewBox="0 0 600 148" preserveAspectRatio="none" aria-label="Altitude du Soleil de minuit à minuit">
      @for (y of [14,44,74,104,134]; track y) {
        <path [attr.d]="'M0 '+y+'H600'" [attr.stroke]="y===74?'#8997b4':'#354566'" stroke-dasharray="4 6"/>
      }
      <polyline [attr.points]="points()" stroke="#ffca7e" stroke-width="2.5" vector-effect="non-scaling-stroke" fill="none"/>
      <path [attr.d]="'M'+x()+' 0V148'" stroke="#97c7ff"/>
      <circle [attr.cx]="x()" [attr.cy]="74-core.sky().sun.altitude*.74" r="6" fill="#ffe7a1" stroke="#644322" stroke-width="2"/>
    </svg>
    <div class="top">@for (t of ticks();track $index) {<span>{{ core.time.format(t) }}</span>}</div>`,
  styles: [`:host{display:block;background:#101b33;color:#e9eeff;padding:20px;border:1px solid #293858;border-radius:18px;margin-top:18px}
    .top {display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}span{font:12px 'DM Mono',monospace;color:#afc5ee}
    svg{display:block;width:100%;height:140px;margin:10px 0;overflow:visible}`]
})
export class SunCurveComponent {
  readonly core = inject(EphemerisService);
  readonly points = computed(() => {
    const { start,end,sun } = this.core.day();
    return sun.path.map((p,i) => Math.min(600,i*600000/(end-start)*600) + ',' + (74-p.altitude*.74)).join(' ');
  });
  readonly x = computed(() => 600 * (this.core.time.minute()-this.core.day().start)/(this.core.day().end-this.core.day().start));
  readonly ticks = computed(() => {
    const day = this.core.day();
    return Array.from({length:5},(_,i)=>day.start+i*(day.end-day.start)/4);
  });
}

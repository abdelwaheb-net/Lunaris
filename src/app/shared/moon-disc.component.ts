import { Component, computed, input } from '@angular/core';
let counter = 0;

@Component({
  selector: 'app-moon-disc',
  template: `
    <svg viewBox="-108 -108 216 216" role="img" aria-label="Phase lunaire schématique">
      <defs>
        <radialGradient [attr.id]="id" cx=".38" cy=".34" r=".68">
          <stop stop-color="#f6f5ec"/><stop offset=".7" stop-color="#c7d5e9"/><stop offset="1" stop-color="#778dad"/>
        </radialGradient>
        <clipPath [attr.id]="id+'c'"><circle r="100"/></clipPath>
      </defs>
      <g [attr.clip-path]="'url(#'+id+'c)'">
        <circle r="100" [attr.fill]="'url(#'+id+')'"/>
        <path fill="#586e8f" opacity=".42" d="M-100 -12Q-84-62-55-47C-28-83 6-61 0-29Q-10-9-26-12C-39 7-65 2-48 24Q-44 47-73 53Z
        M15-24C34-57 41-38 54-39Q71-27 56-12Q87 7 58 23Q48 45 36 15Q1 6 15-24M68-43Q86-57 90-32Q78-16 68-43"/>
        @for (c of craters; track $index) {
          <circle [attr.cx]="c.x" [attr.cy]="c.y" [attr.r]="c.r" fill="#4e5a78" stroke="#fff" stroke-width="1.2" [attr.opacity]="c.o"/>
        }
        <path [attr.d]="shadow()" fill="#0b142d" opacity=".93"/>
      </g>
      <circle r="100" fill="none" stroke="#bed8ff" stroke-opacity=".28"/>
    </svg>`,
  styles: [':host{display:block;min-width:0} svg{display:block;width:100%;filter:drop-shadow(0 0 28px #749eff36)}']
})
export class MoonDiscComponent {
  readonly phase = input.required<number>();
  readonly fraction = input.required<number>();
  readonly id = 'lunaris-disc-' + counter++;
  readonly craters = Array.from({length:220},(_,i) => ({
    x: 99*Math.sin(i*34.3), y: 99*Math.cos(i*56.7), r: 1+(i%13 === 0 ? 6 : i%3), o: .07 + i%7*.026
  }));
  readonly shadow = computed(() => {
    const f = Math.max(0,Math.min(1,this.fraction()));
    const left = this.phase() < .5 ? 0 : 1;
    const sweep = f < .5 ? left : 1-left;
    return 'M0 -100A100 100 0 0 ' + left + ' 0 100 A' + Math.abs(100-200*f) + ' 100 0 0 ' + sweep + ' 0 -100Z';
  });
}

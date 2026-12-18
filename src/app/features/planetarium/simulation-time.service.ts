import { Injectable, signal } from '@angular/core';
import { dayMs } from '../../core/config';
@Injectable()
export class SimulationTimeController {
  readonly time=signal(Date.now());
  readonly speed=signal(1);
  readonly simulated=signal(false);
  readonly playing=signal(false);
  private animation=0;
  seek(t:number) {
    if(!Number.isFinite(t)||t<Date.UTC(1900,0)||t>=Date.UTC(2101,0))return false;
    this.stop();this.simulated.set(true);this.time.set(t);return true;
  }
  present(){this.stop();this.time.set(Date.now());this.simulated.set(false);}
  toggle() {
    if (this.playing()) { this.stop(); return; }
    this.playing.set(true);
    this.simulated.set(true);
    let previous=performance.now();
    const animate=(now:number)=>{
      if (now-previous>40) {
        const next=Math.round(this.time()+Math.min(now-previous,200)*this.speed()*dayMs/1000);
        if (next<Date.UTC(1900,0) || next>=Date.UTC(2101,0)) {this.stop();return;}
        this.time.set(next);
        previous=now;
      }
      this.animation=requestAnimationFrame(animate);
    };
    this.animation=requestAnimationFrame(animate);
  }
  stop(){cancelAnimationFrame(this.animation);this.playing.set(false);}
  ngOnDestroy(){this.stop();}
}

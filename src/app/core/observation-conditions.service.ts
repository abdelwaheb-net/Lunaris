import { Injectable, computed, inject } from '@angular/core';
import { Body } from 'astronomy-engine';
import { direction } from './ephemeris';
import { EphemerisService } from './luminaries.service';
import { PreferencesService } from './preferences.service';
import { planets } from './planetary-calculations.service';
import { minute } from './config';

export interface WindowOfSky {
  start: number;
  end: number;
  best: number;
  altitude: number;
  azimuth: number;
}

@Injectable({ providedIn: 'root' })
export class ObservationConditionsService {
  private readonly core = inject(EphemerisService);
  private readonly prefs = inject(PreferencesService);
  private readonly solarHeight = computed(() =>
    direction(Body.Sun,this.core.time.minute(),this.core.site(),false).altitude);
  readonly label = computed(() => {
    const { moon } = this.core.sky();
    const sun = this.solarHeight();
    if (sun > -6) return sun >= 0 ? 'Jour' : 'Crépuscule civil';
    if (sun > -12) return 'Crépuscule nautique';
    if (sun > -18) return 'Crépuscule astronomique';
    return moon.altitude > 0 ? 'Nuit avec Lune' : 'Nuit sans Lune';
  });
  // Keep the remaining dark hours after midnight, then switch to the coming evening.
  readonly evening = computed(() => {
    const local = this.core.time.local(this.core.time.minute());
    const today = local.withPlainTime('12:00');
    return (local.hour < 12 && this.solarHeight() <= this.prefs.value().darkness
      ? today.subtract({ days: 1 }) : today).epochMilliseconds;
  });
  readonly samples = computed(() => {
    const start = this.evening();
    const end = this.core.time.local(start).add({ days: 1 }).epochMilliseconds;
    const site = this.core.site();
    const samples = [];
    for (let time = start; time < end; time += 10 * minute) {
      samples.push({ time, sun: direction(Body.Sun,time,site,false).altitude, moon: direction(Body.Moon,time,site).altitude });
    }
    return samples;
  });
  readonly targets = computed(() => [...planets, { id: Body.Moon, name: 'Lune', color: '#c1d6ff' }]
    .map(target => ({ ...target, windows: this.windows(target.id) })));
  readonly remaining = computed(() => this.targets().map(target => ({
    ...target, windows: target.windows.filter(w => w.end > this.core.time.minute())
  })));
  windows(body: Body) {
    const { darkness, minAltitude } = this.prefs.value();
    const site = this.core.site();
    const result: WindowOfSky[] = [];
    let window: WindowOfSky | undefined;
    for (const { time, sun } of this.samples()) {
      const pos = sun <= darkness ? direction(body, time, site) : null;
      if (!pos || pos.altitude < minAltitude) { window = undefined; continue; }
      if (!window) {
        window = { start: time, end: time, best: time, ...pos };
        result.push(window);
      }
      window.end = time;
      if (pos.altitude > window.altitude) Object.assign(window, { best: time, ...pos });
    }
    return result;
  }
}

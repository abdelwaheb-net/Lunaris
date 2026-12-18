import { Injectable, computed, inject } from '@angular/core';
import { Body, EclipseKind, Observer, SearchLocalSolarEclipse, SearchLunarEclipse, SearchRiseSet } from 'astronomy-engine';
import { direction } from './ephemeris';
import { EphemerisService } from './luminaries.service';
import { dayMs, minute } from './config';

export interface Eclipse {
  solar: boolean;
  title: string;
  peak: number;
  start: number;
  end: number;
  visible: boolean;
  firstVisible: number | null;
  phases: { name: string; start: number; end: number }[];
}
const kinds: Record<EclipseKind,string> = {
  penumbral: 'pénombrale', partial: 'partielle', total: 'totale', annular: 'annulaire'
};

@Injectable({ providedIn: 'root' })
export class EclipseCalculationsService {
  private readonly core = inject(EphemerisService);
  private readonly result = computed(() => {
    try { return this.calculate(this.core.day().start, this.core.site()); }
    catch { return null; }
  });
  readonly unavailable = computed(() => this.result() === null);
  readonly calendar = computed(() => this.result() ?? []);
  readonly upcoming = computed(() => this.calendar().filter(item => item.end > this.core.time.minute()));
  readonly nextVisible = computed(() => this.upcoming().find(item => item.visible));

  calculate(from: number, site: Observer, until=Infinity) {
    const results: Eclipse[] = [];
    const visibility = (body: Body, start: number, end: number) => {
      // SearchRiseSet includes the apparent upper limb. The center may still be below the horizon.
      const rise = SearchRiseSet(body, site, 1, new Date(start), (end-start)/dayMs);
      const set = SearchRiseSet(body, site, -1, new Date(start), (end-start)/dayMs);
      const up = set && (!rise || +set.date < +rise.date) ||
        (!set && !rise && direction(body,start,site).altitude >= 0);
      const firstVisible = up ? start : rise ? +rise.date : null;
      return { firstVisible, visible: firstVisible !== null };
    };
    let cursor = from - dayMs;
    for (let i = 0; i < 3; i++) {
      const event = SearchLocalSolarEclipse(new Date(cursor),site);
      const start = +event.partial_begin.time.date;
      if(start>=until)break;
      const end = +event.partial_end.time.date;
      const phases = [{ name: 'Premier au dernier contact', start, end }];
      if (event.total_begin && event.total_end) phases.push({ name: 'Phase centrale',
        start: +event.total_begin.time.date, end: +event.total_end.time.date });
      results.push({ solar: true, title: 'Éclipse solaire ' + kinds[event.kind], peak: +event.peak.time.date,
        start, end, ...visibility(Body.Sun,start,end), phases });
      cursor = end + 10 * dayMs;
    }
    cursor = from - dayMs;
    for (let i = 0; i < 6; i++) {
      const event = SearchLunarEclipse(new Date(cursor));
      const peak = +event.peak.date;
      if(peak>=until)break;
      const phases = [
        { name: 'Pénombre', duration: event.sd_penum }, { name: 'Ombre', duration: event.sd_partial },
        { name: 'Totalité', duration: event.sd_total }
      ].filter(p => p.duration > 0).map(p => ({ name: p.name, start: Math.round(peak - p.duration * minute),
        end: Math.round(peak + p.duration * minute) }));
      const { start, end } = phases[0];
      results.push({ solar: false, title: 'Éclipse lunaire ' + kinds[event.kind], peak, start,end,
        ...visibility(Body.Moon,start,end), phases });
      cursor = end + 10 * dayMs;
    }
    return results.sort((a,b) => a.peak - b.peak);
  }
}

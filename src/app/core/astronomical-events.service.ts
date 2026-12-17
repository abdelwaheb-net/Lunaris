import { Injectable, computed, inject } from '@angular/core';
import { SkyEvent } from '../models/platform';
import { EphemerisService } from './luminaries.service';
import { EclipseCalculationsService } from './eclipse-calculations.service';

@Injectable({ providedIn: 'root' })
export class AstronomicalEventsService {
  private readonly core = inject(EphemerisService);
  private readonly eclipses = inject(EclipseCalculationsService);
  readonly upcoming = computed<SkyEvent[]>(() => {
    const day = this.core.day();
    const sky = this.core.sky();
    const items: SkyEvent[] = [
      { title: 'Pleine lune', time: sky.nextFull, type: 'full', link: '/lune' },
      { title: 'Nouvelle lune', time: sky.nextNew, type: 'new', link: '/lune' },
      ...this.eclipses.upcoming().filter(e => e.visible).map(e => ({
        title: e.title, time: e.firstVisible ?? e.start, type: 'eclipse' as const, link: '/eclipses', detail: 'Début de la visibilité théorique'
      }))
    ];
    for (const body of ['sun','moon'] as const) {
      for (const event of day[body].events) items.push({
        title: (event.rising ? 'Lever' : 'Coucher') + (body === 'sun' ? ' du Soleil' : ' de la Lune'),
        time: event.time, type: 'sky', link: '/ciel', detail: 'Azimut ' + Math.round(event.azimuth) + '°'
      });
    }
    if (day.astronomical.dusk) items.push({ title: 'Début de nuit astronomique', time: day.astronomical.dusk,
      type: 'sky', link: '/photo' });
    return items.filter(event => event.time > this.core.time.minute()).sort((a,b) => a.time - b.time);
  });
}

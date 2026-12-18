import { Injectable, computed, inject } from '@angular/core';
import { Body, SearchAltitude, Equator, GeoVector, RotateVector, Rotation_EQJ_EQD, EquatorFromVector, SiderealTime } from 'astronomy-engine';
import { currentSky, dailySky, direction } from './ephemeris';
import { AstronomicalTimeService } from './astronomical-time.service';
import { PreferencesService } from './preferences.service';
import { prayerMethods } from '../models/platform';
import { dayMs, minute } from './config';

@Injectable({ providedIn: 'root' })
export class EphemerisService {
  readonly time = inject(AstronomicalTimeService);
  readonly day = computed(() => dailySky(this.time.date(), this.time.place()));
  readonly sky = computed(() => currentSky(this.time.minute(), this.day()));
  readonly site = computed(() => this.day().site);
}

@Injectable({ providedIn: 'root' })
export class LunarCalculationsService {
  private readonly core = inject(EphemerisService);
  readonly current = this.core.sky;
  readonly track = computed(() => this.core.day().moon);
  at(t: number) { return direction(Body.Moon, t, this.core.site()); }
  phaseName(phase: number) {
    if (phase < .03 || phase > .97) return 'Nouvelle lune';
    if (phase < .22) return 'Premier croissant';
    if (phase < .28) return 'Premier quartier';
    if (phase < .47) return 'Gibbeuse croissante';
    if (phase < .53) return 'Pleine lune';
    if (phase < .72) return 'Gibbeuse décroissante';
    if (phase < .78) return 'Dernier quartier';
    return 'Dernier croissant';
  }
}

@Injectable({ providedIn: 'root' })
export class SolarCalculationsService {
  private readonly core = inject(EphemerisService);
  private readonly preferences = inject(PreferencesService);
  readonly day = this.core.day;
  readonly current = computed(() => this.core.sky().sun);
  at(t: number) { return direction(Body.Sun, t, this.core.site()); }

  subsolarPoint(date: Date) {
    return this.subpoint(Body.Sun,date);
  }
  subpoint(body:Body,date:Date) {
    const vector = RotateVector(Rotation_EQJ_EQD(date), GeoVector(body, date, true));
    const { ra, dec } = EquatorFromVector(vector);
    return { declination: dec, longitude: ((ra - SiderealTime(date)) * 15 + 540) % 360 - 180 };
  }

  readonly prayers = computed(() => {
    const day = this.day();
    const { site, start, end, transit } = day;
    const p = this.preferences.value();
    const angles = p.method === 'custom' ? p : prayerMethods[p.method];
    const crossing = (alt: number, sign: number, from = start) => {
      const event = SearchAltitude(Body.Sun, site, sign, new Date(from), (end - from) / dayMs, alt);
      const t = event?.date.getTime();
      return t != null && t >= from && t < end ? t : null;
    };
    const rise = day.sun.events.find(e => e.rising)?.time ?? null;
    const set = day.sun.events.find(e => !e.rising)?.time ?? null;
    let asr: number | null = null;
    if (transit !== null) {
      const dec = Equator(Body.Sun, new Date(transit), site, true, true).dec;
      const zenith = Math.abs(site.latitude - dec) * Math.PI / 180;
      if (zenith < Math.PI / 2) asr = crossing(Math.atan(1 / (p.shadow + Math.tan(zenith))) * 180 / Math.PI, -1, transit);
    }
    // Night fractions are bounded by actual adjacent sunset/sunrise instants,
    // including on DST transitions. No estimate in the absence of those bounds.
    const prayer = (angle: number, morning: boolean) => {
      const exact = crossing(-angle, morning ? 1 : -1);
      const anchor = morning ? rise : set;
      const direct = { time: exact, adjusted: false };
      if (p.polar === 'none' || anchor === null) return direct;
      const sign = morning ? -1 : 1;
      const adjacent = this.core.time.local(anchor).add({ days: sign }).toPlainDate().toString();
      const other = dailySky(adjacent, this.core.time.place()).sun.events.find(e => e.rising !== morning)?.time;
      if (other == null || Math.abs(other - anchor) < minute) return direct;
      const fraction = p.polar === 'half' ? .5 : p.polar === 'seventh' ? 1/7 : angle / 60;
      const limit = anchor + (other - anchor) * fraction;
      return exact == null || (exact - limit) * sign > 0 ? { time: Math.round(limit), adjusted: true } : direct;
    };
    return { fajr: prayer(angles.fajr, true), dhuhr: transit, asr, maghrib: set, isha: prayer(angles.isha, false) };
  });
}

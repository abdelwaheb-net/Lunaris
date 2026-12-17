import { inject, Injectable } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { LunarCalculationsService } from './luminaries.service';
import { currentSky, dailySky, Track } from './ephemeris';
import * as SunCalc from 'suncalc';
import { Location, MoonData, SunData } from '../models/astronomy.models';

@Injectable({ providedIn: 'root' })
export class AstronomyService {
  private clock?: { zone: string; formatter: Intl.DateTimeFormat };

  formatTime(time: Date | number | null, zone: string): string {
    if (time === null || !Number.isFinite(+time)) return '—';
    if (this.clock?.zone !== zone) {
      this.clock = { zone, formatter: new Intl.DateTimeFormat('fr-FR', {
        timeZone: zone, hour: '2-digit', minute: '2-digit'
      }) };
    }
    return this.clock.formatter.format(time);
  }

  formatDuration(minutes: number): string {
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
  }

  // Photography bands use geometric solar elevation, before atmospheric refraction.
  photographicLight(date: Date, place: Location): string {
    const elevation = SunCalc.getPosition(date, place.latitude, place.longitude).altitude * 180 / Math.PI;
    if (elevation >= 6) return 'Plein jour';
    if (elevation >= -4) return 'Heure dorée';
    if (elevation >= -6) return 'Heure bleue';
    if (elevation >= -12) return 'Crépuscule nautique';
    if (elevation >= -18) return 'Crépuscule astronomique';
    return 'Nuit astronomique';
  }

  private readonly lunar = inject(LunarCalculationsService);
  phaseName(phase: number) { return this.lunar.phaseName(phase); }

  private snapshot(date: Date, place: Location) {
    const local = Temporal.Instant.fromEpochMilliseconds(+date).toZonedDateTimeISO(place.timezone);
    const day = dailySky(local.toPlainDate().toString(), place);
    return { day, sky: currentSky(+date, day) };
  }
  private event(track: Track, rising: boolean) {
    const event = track.events.find(e => e.rising === rising);
    return event ? new Date(event.time) : null;
  }
  sun(date: Date, place: Location): SunData {
    const { day, sky } = this.snapshot(date, place);
    const optional = (value: number | null) => value == null ? null : new Date(value);
    return { sunrise: this.event(day.sun,true), sunset: this.event(day.sun,false),
      dawn: optional(day.civil.dawn), dusk: optional(day.civil.dusk), solarNoon: optional(day.transit),
      dayLength: day.daylight * 60000, altitude: sky.sun.altitude * Math.PI / 180, azimuth: sky.sun.azimuth };
  }
  moon(date: Date, place: Location): MoonData {
    const { day, sky } = this.snapshot(date, place);
    return { rise: this.event(day.moon,true), set: this.event(day.moon,false),
      phase: sky.phase, illumination: sky.illumination,
      altitude: sky.moon.altitude * Math.PI / 180, azimuth: sky.moon.azimuth };
  }
  calendarNoon(year: number, month: number, day: number, place: Location) {
    const noon = Temporal.ZonedDateTime.from({ year, month: month + 1, day, hour: 12, timeZone: place.timezone });
    return new Date(noon.epochMilliseconds);
  }
  moonForCalendarDate(year: number, month: number, day: number, place: Location) {
    return this.moon(this.calendarNoon(year, month, day, place), place);
  }
}

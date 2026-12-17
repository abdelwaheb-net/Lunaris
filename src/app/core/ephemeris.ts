import { Temporal } from '@js-temporal/polyfill';
import {
  AstroTime, Body, Equator, Horizon, Illumination, KM_PER_AU, MoonPhase, Observer,
  SearchAltitude, SearchHourAngle, SearchMoonPhase, SearchRiseSet
} from 'astronomy-engine';
import { Location } from '../models/astronomy.models';

export const bodies = ['sun', 'moon'] as const;
export type Star = typeof bodies[number];
export interface Direction { azimuth: number; altitude: number }
export interface HorizonEvent extends Direction { time: number; rising: boolean }
export interface Track { path: Direction[]; events: HorizonEvent[]; arcs: Direction[][] }
export interface Layers { sun: boolean; moon: boolean; sunPath: boolean; moonPath: boolean }
export interface SkyFrame {
  time: number;
  place: Location;
  day: ReturnType<typeof dailySky>;
  sky: ReturnType<typeof currentSky>;
  layers: Layers;
}

const dayMs = 86_400_000;
const rad = Math.PI / 180;

// Apparent topocentric coordinates, including lunar parallax and standard refraction.
export function direction(body: Body, time: number, site: Observer, apparent = true): Direction {
  const instant = new AstroTime(new Date(time));
  const equatorial = Equator(body, instant, site, true, true);
  const { azimuth, altitude } = Horizon(instant, site, equatorial.ra, equatorial.dec, apparent ? 'normal' : undefined);
  return { azimuth, altitude };
}

function track(body: Body, site: Observer, start: number, end: number): Track {
  const events: HorizonEvent[] = [];
  for (const sign of [1, -1]) {
    let from = start;
    while (from < end) {
      const crossing = SearchRiseSet(body, site, sign, new Date(from), (end - from) / dayMs);
      if (!crossing) break;
      const time = crossing.date.getTime();
      if (time >= end || time < from) break;
      events.push({ time, rising: sign === 1, ...direction(body, time, site) });
      from = time + 60_000;
    }
  }
  events.sort((a, b) => a.time - b.time);
  const path: Direction[] = [];
  for (let t = start; t < end; t += 600_000) path.push(direction(body, t, site));
  path.push(direction(body, end, site));
  return { events, path, arcs: visibleArcs(path) };
}

function lunarCycle(start: number, angle: number) {
  // Keep both candidates so "next" changes at the event, even during playback.
  const first = SearchMoonPhase(angle, new Date(start), 35)!.date.getTime();
  const following = SearchMoonPhase(angle, new Date(first + dayMs), 35)!.date.getTime();
  return { first, following };
}

// Shared LRU for the dashboard, simulators and local observing tools.
const days = new Map<string, ReturnType<typeof calculateDay>>();
export function dailySky(date: string, place: Location) {
  const key = JSON.stringify([date, place.timezone, place.latitude, place.longitude, place.elevation]);
  const day = days.get(key) ?? calculateDay(date, place);
  days.delete(key);
  days.set(key, day);
  if (days.size > 12) days.delete(days.keys().next().value!);
  return day;
}

function calculateDay(date: string, place: Location) {
  const civil = Temporal.PlainDate.from(date);
  const start = civil.toZonedDateTime(place.timezone).epochMilliseconds;
  const end = civil.add({ days: 1 }).toZonedDateTime(place.timezone).epochMilliseconds;
  const site = new Observer(place.latitude, place.longitude, place.elevation ?? 0);
  const sun = track(Body.Sun, site, start, end);
  const moon = track(Body.Moon, site, start, end);
  const within = (event: AstroTime | null) => {
    const t = event?.date.getTime();
    return t !== undefined && t >= start && t < end ? t : null;
  };
  const transit = within(SearchHourAngle(Body.Sun, site, 0, new Date(start)).time);
  const threshold = (altitude: number) => {
    const find = (sign: number) => within(SearchAltitude(Body.Sun, site, sign,
      new Date(start), (end - start) / dayMs, altitude));
    return { dawn: find(1), dusk: find(-1) };
  };

  // Sum visible intervals, including days beginning in daylight or with no crossing.
  let up = sun.events.length ? !sun.events[0].rising : sun.path[0].altitude >= -0.27;
  let since = start;
  let daylight = 0;
  for (const event of sun.events) {
    if (up) daylight += event.time - since;
    since = event.time;
    up = event.rising;
  }
  if (up) daylight += end - since;

  return {
    site, start, end, sun, moon, transit, daylight: Math.round(daylight / 60_000),
    civil: threshold(-6), nautical: threshold(-12), astronomical: threshold(-18),
    golden: threshold(6), blue: threshold(-4),
    previousNew: SearchMoonPhase(0, new Date(start), -35)!.date.getTime(),
    newMoon: lunarCycle(start, 0), fullMoon: lunarCycle(start, 180)
  };
}

export function nextCrossing(body: Star, rising: boolean, from: number, site: Observer): HorizonEvent | null {
  const object = body === 'sun' ? Body.Sun : Body.Moon;
  const event = SearchRiseSet(object, site, rising ? 1 : -1, new Date(from), 370);
  if (!event) return null;
  const time = event.date.getTime();
  return { time, rising, ...direction(object, time, site) };
}

const snapshots = new WeakMap<ReturnType<typeof dailySky>, { time: number; value: ReturnType<typeof calculateSky> }>();
export function currentSky(time: number, day: ReturnType<typeof dailySky>) {
  const snapshot = snapshots.get(day);
  if (snapshot?.time === time) return snapshot.value;
  const value = calculateSky(time, day);
  snapshots.set(day, { time, value });
  return value;
}

export function lunarLight(instant: Date) {
  const light = Illumination(Body.Moon, instant);
  return { illumination: light.phase_fraction, phase: MoonPhase(instant) / 360, distance: light.geo_dist * KM_PER_AU };
}

function calculateSky(time: number, day: ReturnType<typeof dailySky>) {
  const sun = direction(Body.Sun, time, day.site);
  const moon = direction(Body.Moon, time, day.site);
  const instant = new Date(time);
  const previous = day.newMoon.first <= time ? day.newMoon.first : day.previousNew;
  const next = (cycle: ReturnType<typeof lunarCycle>) => time < cycle.first ? cycle.first : cycle.following;

  // Project the Sun onto the Moon's local tangent plane. Angle clockwise from up.
  const delta = (sun.azimuth - moon.azimuth) * rad;
  const s = sun.altitude * rad;
  const m = moon.altitude * rad;
  const limb = Math.atan2(Math.cos(s) * Math.sin(delta),
    Math.sin(s) * Math.cos(m) - Math.cos(s) * Math.sin(m) * Math.cos(delta));
  return {
    sun, moon, limb, ...lunarLight(instant), age: (time - previous) / dayMs,
    nextFull: next(day.fullMoon), nextNew: next(day.newMoon)
  };
}

// Each above-horizon section is a distinct line, including across local midnight.
export function visibleArcs(path: Direction[]): Direction[][] {
  const arcs: Direction[][] = [];
  let arc: Direction[] = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    const prev = path[i - 1];
    if (prev && (p.altitude >= 0) !== (prev.altitude >= 0)) {
      const delta = ((p.azimuth - prev.azimuth + 540) % 360) - 180;
      arc.push({ azimuth: prev.azimuth + delta * prev.altitude / (prev.altitude - p.altitude), altitude: 0 });
      if (p.altitude < 0) {
        arcs.push(arc);
        arc = [];
      }
    }
    if (p.altitude >= 0) arc.push(p);
  }
  if (arc.length > 1) arcs.push(arc);
  return arcs;
}

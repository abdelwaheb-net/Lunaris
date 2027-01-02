import { Temporal } from '@js-temporal/polyfill';
import { AngleBetween, Body, Equator, EquatorFromVector, GeoVector, Horizon, KM_PER_AU,
  Observer, Refraction, RotateVector, Rotation_EQJ_EQD, SearchMoonPhase, SearchRiseSet } from 'astronomy-engine';
import { dayMs, hour, minute } from '../../core/config';
import { radii } from '../../core/body-facts';
import { Location } from '../../models/astronomy.models';
import { classify, Geometry, Model, Results, unavailable, zone } from './visibility-models';

export interface Evening {
  date: string;
  calculated: number;
  sunset: number | null;
  moonset: number | null;
  lag: number | null;
  conjunction: number | null;
  nextNew: number | null;
  age: number | null;
  dusk: Geometry | null;
  best: Geometry | null;
  results: Results;
  reason: 'noSun' | 'noMoon' | 'before' | 'set' | 'outside' | 'missing' | null;
}
const rad = Math.PI / 180;
const lunarRadiusKm = radii['Lune'];

export function geometry(time: number, site: Observer): Geometry {
  return geometrySample(time, site).result;
}

// The same apparent geocentric vectors are used for the live frame and
// for the path sampled over a lunation. All path samples share one EQD frame.
export function geocentric(body:Body, date:Date, rotation=Rotation_EQJ_EQD(date)){
  const vector=GeoVector(body,date,true);
  return {vector,ofDate:RotateVector(rotation,vector)};
}

// Keep the source vectors for the Studio. Grid workers and evening records
// retain only scalar geometry, independent of the rendering library.
export function geometrySample(time: number, site: Observer) {
  const date = new Date(time);
  const rotation = Rotation_EQJ_EQD(date);
  const geo = (body: Body) => {
    const {vector,ofDate} = geocentric(body,date,rotation);
    const eq = EquatorFromVector(ofDate);
    return { vector, ofDate, altitude: Horizon(date, site, eq.ra, eq.dec).altitude };
  };
  const moon = geo(Body.Moon), sun = geo(Body.Sun);
  const geoElongation = AngleBetween(moon.vector, sun.vector);
  const m = Equator(Body.Moon, date, site, true, true);
  const s = Equator(Body.Sun, date, site, true, true);
  const hm = Horizon(date, site, m.ra, m.dec);
  const hs = Horizon(date, site, s.ra, s.dec);
  const apparentMoon = Horizon(date, site, m.ra, m.dec, 'normal');
  const apparentSun = Horizon(date, site, s.ra, s.dec, 'normal');
  const sd = Math.asin(lunarRadiusKm / (m.dist * KM_PER_AU)) / rad;
  const lower = hm.altitude - sd;
  const arcl = AngleBetween(m.vec, s.vec);
  const daz = Math.abs((hm.azimuth - hs.azimuth + 540) % 360 - 180);
  const cosine = Math.sin(apparentMoon.altitude * rad) * Math.sin(apparentSun.altitude * rad) +
    Math.cos(apparentMoon.altitude * rad) * Math.cos(apparentSun.altitude * rad) * Math.cos(daz * rad);
  const result = {
    time, altitude:apparentMoon.altitude, azimuth:apparentMoon.azimuth, daz, elongation: Math.acos(Math.max(-1, Math.min(1, cosine))) / rad,
    airlessElongation:arcl, airlessAltitude:hm.altitude, sunAltitude:apparentSun.altitude, sunAzimuth:apparentSun.azimuth,
    apparentArc: apparentMoon.altitude - apparentSun.altitude,
    geoArc: moon.altitude - sun.altitude, geoElongation,
    airlessArc: hm.altitude - hs.altitude,
    lowerLimb: lower + Refraction('normal', lower),
    width: 60 * sd * (1 - Math.cos(arcl * rad)),
    // NAO TN 69 eq. 3.10 uses the topocentric semidiameter and geocentric ARCL.
    yallopWidth: 60 * sd * (1 - Math.cos(geoElongation * rad))
  };
  if (!Object.values(result).every(Number.isFinite)) throw new Error('Geometry unavailable');
  return {result, moon:m, sun:s, sd, apparentSun, rotation, geoMoon:moon.ofDate, geoSun:sun.ofDate};
}

export function localDate(time: number, timezone: string) {
  return Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(timezone).toPlainDate();
}
export function newMoon(from: number, sign = 1) {
  return SearchMoonPhase(0, new Date(from), sign * 35)?.date.getTime() ?? null;
}
// Share lunations across sites and map samples without rounding the conjunction itself.
const cycles = new Map<number, [number, number, number?]>();
export function cycleAt(time: number): [number, number] | undefined {
  const day = Math.floor(time / dayMs);
  let pair = cycles.get(day);
  if (!pair) {
    const start = day * dayMs;
    const previous = newMoon(start, -1), next = newMoon(start);
    if (previous == null || next == null) return undefined;
    pair = [previous, next];
    if (cycles.size > 256) cycles.clear();
    cycles.set(day, pair);
  }
  if (time < pair[1]) return [pair[0],pair[1]];
  const following = pair[2] ?? newMoon(pair[1] + dayMs);
  if (following === null) return undefined;
  pair[2] = following;
  return [pair[1], following];
}

// The planning window is limited to the first 72 hours, not a visibility threshold.
// Work with civil days in the site's own time zone, including 23/25-hour days.
export function evening(date: string, place: Location): Evening {
  const out: Evening = { date, calculated: Date.now(), sunset:null, moonset:null, lag:null, age:null,
    conjunction:null, nextNew:null, dusk:null, best:null, results:unavailable(), reason:'missing' };
  try {
    const civil = Temporal.PlainDate.from(date);
    const start = civil.toZonedDateTime(place.timezone).epochMilliseconds;
    const end = civil.add({days:1}).toZonedDateTime(place.timezone).epochMilliseconds;
    if (end <= start) return out;
    const site = new Observer(place.latitude, place.longitude, place.elevation ?? 0);
    const ts = SearchRiseSet(Body.Sun, site, -1, new Date(start), (end-start)/dayMs)?.date.getTime();
    const cycle = cycleAt(ts ?? start);
    if (cycle) [out.conjunction, out.nextNew] = cycle;
    if (ts == null || ts >= end || ts < start) {
      // A polar day or night does not preclude a lunar setting. There is
      // no sunset to anchor a lag or a visibility window on this civil day.
      const lunar = SearchRiseSet(Body.Moon, site, -1, new Date(start), (end-start)/dayMs)?.date.getTime();
      if (lunar != null && lunar >= start && lunar < end) out.moonset = lunar;
      return {...out, reason:'noSun'};
    }
    out.sunset = ts;
    out.dusk = geometry(ts, site);
    // Select the adjacent setting on the correct side of sunset, even past midnight.
    const rise = SearchRiseSet(Body.Moon, site, 1, new Date(ts), 1.2)?.date.getTime();
    const set = SearchRiseSet(Body.Moon, site, -1, new Date(ts), 1.2)?.date.getTime();
    const down = rise != null && (set == null || rise < set);
    const tm = down ? SearchRiseSet(Body.Moon, site, -1, new Date(ts), -1.2)?.date.getTime() : set;
    out.moonset = tm ?? null;
    if (tm != null) out.lag = (tm-ts)/minute;
    if (!cycle) return out;
    out.age = (ts-cycle[0])/hour;
    if (cycle[1]-ts <= 36*hour) return {...out, reason:'before', results:unavailable('impossible')};
    if (out.age > 72) return {...out, reason:'outside'};
    if (down || (tm != null && tm <= ts)) return {...out, reason:'set', results:unavailable('impossible')};
    if (tm == null) return {...out, reason:'noMoon', results:classify(out.dusk, null)};
    const best = Math.round(ts + (tm-ts)*4/9);
    const sunrise = SearchRiseSet(Body.Sun, site, 1, new Date(ts+1000), (best-ts)/dayMs);
    if (sunrise && sunrise.date.getTime() <= best) return {...out, reason:'noMoon', results:classify(out.dusk, null)};
    out.best = geometry(best, site);
    out.results = classify(out.dusk, out.best);
    out.reason = null;
    return out;
  } catch { return out; }
}

export function eveningsAfter(conjunction: number, place: Location) {
  const start = localDate(conjunction, place.timezone);
  return [0,1,2,3].map(days => evening(start.add({days}).toString(), place))
    .filter(e => e.sunset != null && e.sunset >= conjunction && e.sunset-conjunction <= 72*hour);
}
export function opportunity(e: Evening, model: Model) {
  const area = zone(e.results[model].rating);
  return area === 'favorable' || area === 'uncertain';
}

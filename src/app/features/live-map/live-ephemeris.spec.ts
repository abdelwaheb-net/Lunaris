import { describe, expect, it } from 'vitest';
import { Location } from '../../models/astronomy.models';
import { currentSky, dailySky, nextCrossing, visibleArcs } from './live-ephemeris';

const paris: Location = {
  city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris'
};
const tromso: Location = {
  city: 'Tromsø', country: 'Norvège', latitude: 69.6492, longitude: 18.9553, timezone: 'Europe/Oslo'
};

describe('Journée civile de l’observateur', () => {
  it.each([
    { date: '2026-03-29', hours: 23 },
    { date: '2026-10-25', hours: 25 }
  ])('respecte le changement d’heure du $date', ({ date, hours }) => {
    const day = dailySky(date, paris);
    expect(day.end - day.start).toBe(hours * 3_600_000);
    for (const event of [...day.sun.events, ...day.moon.events]) {
      expect(event.time).toBeGreaterThanOrEqual(day.start);
      expect(event.time).toBeLessThan(day.end);
    }
  });

  it('distingue le jour polaire de la nuit polaire', () => {
    const summer = dailySky('2026-06-21', tromso);
    const winter = dailySky('2026-12-21', tromso);
    expect(summer.sun.events).toHaveLength(0);
    expect(winter.sun.events).toHaveLength(0);
    expect(summer.daylight).toBe(1440);
    expect(winter.daylight).toBe(0);
    const rise = nextCrossing('sun', true, winter.start, winter.site);
    expect(rise).not.toBeNull();
    expect(rise?.time).toBeGreaterThan(winter.end);
    expect(rise?.azimuth).toBeGreaterThanOrEqual(0);
    expect(rise?.azimuth).toBeLessThan(360);
  });

  it('situe le Soleil au sud au midi solaire à Paris', () => {
    const day = dailySky('2026-04-10', paris);
    expect(day.transit).not.toBeNull();
    const sky = currentSky(Number(day.transit), day);
    expect(sky.sun.azimuth).toBeCloseTo(180, 1);
    expect(sky.sun.altitude).toBeGreaterThan(0);
    expect(sky.illumination).toBeGreaterThanOrEqual(0);
    expect(sky.illumination).toBeLessThanOrEqual(1);
  });

  it('interpole le passage au nord sans traverser le sud', () => {
    const arcs = visibleArcs([{ azimuth: 359, altitude: -1 }, { azimuth: 1, altitude: 1 }]);
    expect(arcs[0][0].altitude).toBe(0);
    expect(arcs[0][0].azimuth % 360).toBeCloseTo(0);
  });
});

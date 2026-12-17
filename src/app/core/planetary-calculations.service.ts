import { Injectable, computed, inject } from '@angular/core';
import { Body, Constellation, Equator, Horizon, Illumination, KM_PER_AU, PlanetOrbitalPeriod } from 'astronomy-engine';
import { EphemerisService } from './luminaries.service';

export const planets = [
  { id: Body.Mercury, name: 'Mercure', color: '#b9b3a9' },
  { id: Body.Venus, name: 'Vénus', color: '#ffce87' },
  { id: Body.Mars, name: 'Mars', color: '#ff8768' },
  { id: Body.Jupiter, name: 'Jupiter', color: '#e6b092' },
  { id: Body.Saturn, name: 'Saturne', color: '#e9d298' },
  { id: Body.Uranus, name: 'Uranus', color: '#8bece9' },
  { id: Body.Neptune, name: 'Neptune', color: '#699dff' }
] as const;

export interface Coordinates {
  ra: number;
  dec: number;
  altitude: number;
  azimuth: number;
  distance: number;
  constellation: string;
}

@Injectable({ providedIn: 'root' })
export class PlanetaryCalculationsService {
  private readonly core = inject(EphemerisService);
  readonly current = computed(() => this.list(this.core.time.minute()));
  coordinates(body: Body, time: number): Coordinates {
    const date = new Date(time);
    const site = this.core.site();
    const eq = Equator(body,date,site,true,true);
    const j2000 = Equator(body,date,site,false,true);
    const hor = Horizon(date,site,eq.ra,eq.dec,'normal');
    return { ra: eq.ra, dec: eq.dec, distance: eq.dist * KM_PER_AU,
      altitude: hor.altitude, azimuth: hor.azimuth, constellation: Constellation(j2000.ra,j2000.dec).name };
  }
  list(time: number) {
    return planets.map(body => ({ ...body, ...this.coordinates(body.id,time),
      magnitude: Illumination(body.id,new Date(time)).mag, period: PlanetOrbitalPeriod(body.id) }));
  }
}

import { effect, Injectable, signal } from '@angular/core';
import { record, save, stored } from './remote';
import { config } from './config';
import { Location } from '../models/astronomy.models';

export type City = Location & { label: string };
export function validPlace(p: unknown): p is Location {
  if (!record(p) || typeof p['city'] !== 'string' || typeof p['country'] !== 'string' ||
      typeof p['timezone'] !== 'string' || !p['timezone'] ||
      typeof p['latitude'] !== 'number' || !(Math.abs(p['latitude']) <= 90) ||
      typeof p['longitude'] !== 'number' || !(Math.abs(p['longitude']) <= 180) ||
      (p['elevation'] != null && !(typeof p['elevation'] === 'number' && p['elevation'] >= -500 && p['elevation'] <= 10000))) return false;
  try { new Intl.DateTimeFormat('fr', { timeZone: p['timezone'] }); return true; }
  catch { return false; }
}
interface GeocodingResult {
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  admin1?: string;
  timezone?: string;
}

@Injectable({ providedIn: 'root' })
export class LocationService {
  private readonly last = stored('location');
  readonly selected = signal<Location>(validPlace(this.last) ? this.last : {
    city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris'
  });
  readonly saved = signal<Location[]>([]);

  constructor() {
    const saved = stored('places');
    if (Array.isArray(saved)) this.saved.set(saved.filter(validPlace).slice(0, 24));
    effect(() => { save('location', this.selected()); });
    effect(() => { save('places', this.saved()); });
  }
  bookmark() {
    const place = this.selected();
    this.saved.update(old => [place, ...old.filter(p => p.latitude !== place.latitude ||
      p.longitude !== place.longitude)].slice(0, 24));
  }

  async cities(query: string, signal: AbortSignal, language = 'fr', countryCode = ''): Promise<City[]> {
    const parameters = new URLSearchParams({ name: query.trim(), count: '7', language, format: 'json' });
    if (countryCode) parameters.set('countryCode', countryCode);
    const response = await fetch(`${config.geocoder}?${parameters}`, { signal });
    if (!response.ok) throw new Error('Recherche de villes indisponible');
    const data: { results?: GeocodingResult[] } = await response.json();
    signal.throwIfAborted();
    return Promise.all((data.results ?? []).map(async place => {
      let timezone = place.timezone;
      if (timezone) {
        try {
          timezone = new Intl.DateTimeFormat('fr', { timeZone: timezone }).resolvedOptions().timeZone;
        } catch { timezone = undefined; }
      }
      if (!timezone) {
        const { default: lookup } = await import('@photostructure/tz-lookup');
        timezone = lookup(place.latitude, place.longitude);
      }
      return {
        label: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
        city: place.name, country: place.country ?? place.admin1 ?? '—',
        latitude: place.latitude, longitude: place.longitude, elevation: place.elevation, timezone
      };
    }));
  }
}

import { Injectable, signal } from '@angular/core';
import { Location } from '../models/astronomy.models';

export type City = Location & { label: string };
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
  readonly selected = signal<Location>({
    city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris'
  });

  async cities(query: string, signal: AbortSignal): Promise<City[]> {
    const parameters = new URLSearchParams({ name: query.trim(), count: '7', language: 'fr', format: 'json' });
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${parameters}`, { signal });
    if (!response.ok) throw new Error('Recherche de villes indisponible');
    const data: { results?: GeocodingResult[] } = await response.json();
    signal.throwIfAborted();
    return Promise.all((data.results ?? []).map(async place => {
      let timezone = place.timezone;
      if (!timezone) {
        const { default: lookup } = await import('@photostructure/tz-lookup');
        timezone = lookup(place.latitude, place.longitude);
      }
      try {
        timezone = new Intl.DateTimeFormat('fr', { timeZone: timezone }).resolvedOptions().timeZone;
      } catch {
        timezone = 'UTC';
      }
      return {
        label: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
        city: place.name, country: place.country ?? place.admin1 ?? 'Pays inconnu',
        latitude: place.latitude, longitude: place.longitude, elevation: place.elevation, timezone
      };
    }));
  }
}

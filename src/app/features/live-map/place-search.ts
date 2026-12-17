import { importLibrary } from '@googlemaps/js-api-loader';
import tzLookup from '@photostructure/tz-lookup';
import { Location } from '../../models/astronomy.models';

export interface PlaceResult { label: string; place: Location }

export function placeAt(latitude: number, longitude: number, city = 'Point choisi', country = ''): Location {
  const zone = tzLookup(latitude, longitude);
  // An older browser may still use an earlier IANA alias.
  let timezone = zone;
  try {
    timezone = new Intl.DateTimeFormat('fr', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    timezone = 'UTC';
  }
  return { latitude, longitude, city, country: country || 'Pays non déterminé', timezone };
}

export function parseCoordinates(query: string): Location | null {
  const pair = query.trim().match(/^([+-]?\d{1,2}(?:\.\d+)?)°?\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)°?$/);
  if (!pair) return null;
  const lat = Number(pair[1]);
  const lng = Number(pair[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new RangeError('Coordonnées hors limites');
  return placeAt(lat, lng, 'Coordonnées GPS');
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string; housenumber?: string; street?: string;
    city?: string; state?: string; country?: string;
  };
}

// Only invoked on explicit submission. Use a dedicated Photon instance for sustained traffic.
export async function searchPlaces(query: string, useGoogle: boolean, signal: AbortSignal): Promise<PlaceResult[]> {
  if (useGoogle) {
    const { Geocoder } = await importLibrary('geocoding');
    signal.throwIfAborted();
    const { results } = await new Geocoder().geocode({ address: query, fulfillOnZeroResults: true });
    signal.throwIfAborted();
    return results.slice(0, 6).map(result => {
      const component = (type: string) => result.address_components.find(c => c.types.includes(type))?.long_name;
      const point = result.geometry.location;
      const city = component('locality') ?? component('postal_town') ?? result.formatted_address.split(',')[0];
      return { label: result.formatted_address, place: placeAt(point.lat(), point.lng(), city, component('country')) };
    });
  }
  const params = new URLSearchParams({ q: query, limit: '6', lang: 'fr' });
  const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal });
  if (!response.ok) throw new Error('Recherche indisponible');
  const { features } = await response.json() as { features: PhotonFeature[] };
  return features.map(({ geometry, properties: p }) => {
    const [lng, lat] = geometry.coordinates;
    const street = [p.housenumber, p.street].filter(Boolean).join(' ');
    const label = [...new Set([p.name, street, p.city, p.state, p.country].filter(Boolean))].join(', ');
    return { label, place: placeAt(lat, lng, p.city || p.name || street, p.country) };
  });
}

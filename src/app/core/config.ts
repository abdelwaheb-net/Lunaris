export const config = {
  title: 'Lunaris 11.0 · Crescent Intelligence',
  airQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  computing: null as {label:string;models:string[]}|null,
  federation: false,
  collaboration: null as string | null,
  telemetry: false,
  launches: 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=12&format=json',
  news: 'https://api.spaceflightnewsapi.net/v4/articles/?limit=12&ordering=-published_at',
  exoplanets: 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync',
  // Optional same-origin gateway. Leave null to use public feeds directly.
  gateway: null as string | null,
  noaa: 'https://services.swpc.noaa.gov',
  donki: 'https://kauai.ccmc.gsfc.nasa.gov/DONKI/WS/get/CME',
  weather: 'https://api.open-meteo.com/v1/forecast',
  geocoder: 'https://geocoding-api.open-meteo.com/v1/search',
  elements: 'https://celestrak.org/NORAD/elements/gp.php',
  iss: 'https://api.wheretheiss.at/v1/satellites/25544',
  // Same-origin routes, enabled only by the operator after deploying a backend.
  assistant: null as string | null,
  meteors: null as string | null,
  darkness: null as string | null
} as const;
export const minute = 60_000;
export const hour = 60 * minute;
export const dayMs = 24 * hour;

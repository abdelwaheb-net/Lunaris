export const config = {
  title: 'Lunaris 2.0',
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

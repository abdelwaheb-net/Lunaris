export interface Location {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  elevation?: number;
}

export interface SunData {
  sunrise: Date | null;
  sunset: Date | null;
  dawn: Date | null;
  dusk: Date | null;
  solarNoon: Date | null;
  dayLength: number;
  altitude: number;
  azimuth: number;
}

export interface MoonData {
  rise: Date | null;
  set: Date | null;
  phase: number;
  illumination: number;
  altitude: number;
  azimuth: number;
}

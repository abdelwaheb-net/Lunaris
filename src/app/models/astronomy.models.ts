export interface Location {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  elevation?: number;
}

export interface SunData {
  sunrise: Date;
  sunset: Date;
  dawn: Date;
  dusk: Date;
  solarNoon: Date;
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

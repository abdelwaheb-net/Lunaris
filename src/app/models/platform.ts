import { Location } from './astronomy.models';

export const alertTypes = {
  full: 'Pleine lune', new: 'Nouvelle lune', eclipse: 'Éclipses', meteor: 'Essaims météoriques',
  satellite: 'Passages de satellites', sky: 'Événements du ciel', space: 'Bulletins de météo spatiale'
};
export type AlertKind = keyof typeof alertTypes;
export interface SkyEvent {
  time: number;
  title: string;
  type: AlertKind;
  link: string;
  detail?: string;
}
export const prayerMethods = {
  karachi: { name: 'Karachi', fajr: 18, isha: 18 },
  mwl: { name: 'Ligue islamique mondiale', fajr: 18, isha: 17 },
  isna: { name: 'ISNA', fajr: 15, isha: 15 },
  egypt: { name: 'Autorité égyptienne', fajr: 19.5, isha: 17.5 }
};
export interface Preferences {
  expertise: 'beginner' | 'intermediate' | 'expert';
  appearance: 'night' | 'contrast';
  crescentModel: 'Yallop' | 'Odeh' | 'SAAO' | 'Istanbul';
  locale: import('../core/locales').Locale;
  units: 'km' | 'mi';
  method: keyof typeof prayerMethods | 'custom';
  fajr: number;
  isha: number;
  shadow: 1 | 2;
  polar: 'none' | 'angle' | 'half' | 'seventh';
  minAltitude: number;
  darkness: -6 | -12 | -18;
  focal: number;
  crop: number;
  aperture: number;
  alerts: Record<AlertKind, boolean>;
  lead: number;
}
export interface UserProfile {
  preferences: Preferences;
  place: Location;
  saved: Location[];
}
export interface ProfileSync {
  read(signal: AbortSignal): Promise<UserProfile>;
  write(profile: UserProfile, signal: AbortSignal): Promise<void>;
}

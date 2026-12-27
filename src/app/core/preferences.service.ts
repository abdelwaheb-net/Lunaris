import { Injectable, effect, signal } from '@angular/core';
import { Preferences, prayerMethods } from '../models/platform';
import { record, save, stored } from './remote';
import { languages } from './locales';

const defaults: Preferences = {
  expertise: 'beginner', appearance: 'night', crescentModel: 'Yallop',
  locale: 'fr-FR', units: 'km', method: 'karachi', fajr: 18, isha: 18, shadow: 1, polar: 'none',
  minAltitude: 15, darkness: -12, focal: 24, crop: 1, aperture: 2.8, lead: 60,
  alerts: { full: true, new: true, eclipse: true, meteor: false, satellite: false, sky: false, space: false }
};

function restore(): Preferences {
  const p = stored('preferences');
  if (!record(p)) return defaults;
  const options: Preferences = { ...defaults, alerts: { ...defaults.alerts } };
  const choices = {
    expertise: ['beginner','intermediate','expert'], appearance: ['night','contrast'],
    crescentModel: ['Yallop','Odeh','SAAO','Istanbul'],
    locale: languages.map(([id])=>id), units: ['km','mi'], method: [...Object.keys(prayerMethods),'custom'],
    polar: ['none','angle','half','seventh'], shadow: [1,2], darkness: [-6,-12,-18]
  };
  for (const [key, values] of Object.entries(choices)) {
    if (values.some(v => v === p[key])) Object.assign(options, { [key]: p[key] });
  }
  const limits = { fajr: [1,30], isha: [1,30], minAltitude: [0,80], focal: [1,20000],
    crop: [.1,10], aperture: [.5,64], lead: [1,1440] };
  for (const [key, [min,max]] of Object.entries(limits)) {
    const value = p[key];
    if (typeof value === 'number' && value >= min && value <= max) Object.assign(options, { [key]: value });
  }
  const alerts = p['alerts'];
  if (record(alerts)) for (const key of Object.keys(options.alerts)) {
    if (typeof alerts[key] === 'boolean') Object.assign(options.alerts, { [key]: alerts[key] });
  }
  return options;
}

@Injectable({ providedIn: 'root' })
export class PreferencesService {
  readonly value = signal(restore());
  readonly persisted = signal(true);
  constructor() {
    effect(() => this.persisted.set(save('preferences', this.value())));
  }
  patch(change: Partial<Preferences>) { this.value.update(old => ({ ...old, ...change })); }
  distance(km: number, digits = 0) {
    const { units, locale } = this.value();
    return (units === 'mi' ? km / 1.609344 : km).toLocaleString(locale, { maximumFractionDigits: digits }) + ' ' + units;
  }
}

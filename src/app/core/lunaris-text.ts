import { Injectable, computed, inject } from '@angular/core';
import { PreferencesService } from './preferences.service';
import { navigationLabels } from './navigation-labels';
import { rtl } from './locales';
import { translate } from './translations';

@Injectable({providedIn:'root'})
export class LunarisText {
  readonly prefs = inject(PreferencesService);
  readonly locale = computed(() => this.prefs.value().locale);
  readonly index = computed(() => this.locale() === 'fr-FR' ? 0 : this.locale() === 'ar-TN' ? 2 : 1);
  readonly rtl = computed(()=>rtl(this.locale()));
  readonly label=(key:string)=>translate(this.locale(),key);
  readonly t = (fr: string, en: string, ar: string) => this.index()===0?fr:this.index()===2?ar:this.label(en);
  readonly labels = computed(() => navigationLabels[this.locale()].destinations);
  number(value: number | undefined | null, precision = 1, unit = '') {
    return value == null || !Number.isFinite(value) ? '—' :
      value.toLocaleString(this.locale(), {maximumFractionDigits:precision}) + unit;
  }
  angle(value: number | undefined | null, precision = 1) { return this.number(value, precision, '°'); }
  compass(az: number) {
    return this.t('Nord|Nord-est|Est|Sud-est|Sud|Sud-ouest|Ouest|Nord-ouest',
      'North|North-east|East|South-east|South|South-west|West|North-west',
      'الشمال|الشمال الشرقي|الشرق|الجنوب الشرقي|الجنوب|الجنوب الغربي|الغرب|الشمال الغربي')
      .split('|')[Math.round(az / 45) % 8];
  }
  date(iso: string, options: Intl.DateTimeFormatOptions = { dateStyle:'medium' }) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString(this.locale(), {...options,calendar:'gregory',timeZone:'UTC'});
  }
  get missing() { return this.t('Indisponible','Unavailable','غير متاح'); }
  get loading() { return this.t('Chargement…','Loading…','جار التحميل…'); }
  get sunset() { return this.t('Coucher du Soleil','Sunset','غروب الشمس'); }
  get moonset() { return this.t('Coucher de la Lune','Moonset','غروب القمر'); }
  get location() { return this.t('Lieu d’observation','Observing site','موقع الرصد'); }
  get model() { return this.t('Modèle','Model','النموذج'); }
  get next() { return this.t('Prochain Hilal','Next Hilal','الهلال القادم'); }
}

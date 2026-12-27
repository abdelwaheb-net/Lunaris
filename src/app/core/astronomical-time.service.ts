import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { LocationService } from './location.service';
import { PreferencesService } from './preferences.service';

@Injectable({ providedIn: 'root' })
export class AstronomicalTimeService {
  readonly place = inject(LocationService).selected;
  private readonly preferences = inject(PreferencesService);
  readonly now = signal(Date.now());
  readonly minute = computed(() => Math.floor(this.now() / 60_000) * 60_000);
  readonly date = computed(() => this.local(this.minute()).toPlainDate().toString());
  readonly siteKey = computed(() => [this.date(),this.place().latitude,this.place().longitude,this.place().timezone].join('/'));
  private readonly formats = computed(() => {
    const make = (config: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(this.preferences.value().locale,
      { ...config, calendar:'gregory', hourCycle: 'h23', timeZone: this.place().timezone });
    return { clock: make({ timeStyle: 'medium' }), hour: make({ timeStyle: 'short' }),
      stamp: make({ dateStyle: 'medium', timeStyle: 'short' }), date: make({ dateStyle: 'full' }) };
  });

  constructor() {
    const timer = window.setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => window.clearInterval(timer));
  }
  local(time: number) {
    return Temporal.Instant.fromEpochMilliseconds(Math.trunc(time)).toZonedDateTimeISO(this.place().timezone);
  }
  parse(value: string) {
    return Temporal.PlainDateTime.from(value).toZonedDateTime(this.place().timezone, { disambiguation: 'reject' }).epochMilliseconds;
  }
  input(time: number) { return this.local(time).toPlainDateTime().toString({ smallestUnit: 'minute' }); }
  format(time: number | null | undefined, kind: 'clock' | 'hour' | 'stamp' | 'date' = 'hour') {
    return time == null || !Number.isFinite(time) ? '—' : this.formats()[kind].format(time);
  }
  countdown(target: number) {
    const seconds = Math.max(0, Math.ceil((target - this.now()) / 1000));
    return Math.floor(seconds / 86400) + ' j ' + [seconds / 3600, seconds / 60, seconds]
      .map((v,i) => String(Math.floor(v) % (i ? 60 : 24)).padStart(2,'0')).join(':');
  }
}

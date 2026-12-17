import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AstronomyService } from './core/astronomy.service';
import { City, LocationService } from './core/location.service';
import { SolarMapComponent } from './features/solar-map/solar-map.component';
import { MoonTrackerComponent } from './features/moon-tracker/moon-tracker.component';
import { LiveMapComponent } from './features/live-map/live-map.component';

type LookupStatus = 'idle' | 'loading' | 'error';

@Component({
  selector: 'app-root',
  imports: [FormsModule, DecimalPipe, RouterLink, RouterOutlet, SolarMapComponent, MoonTrackerComponent, LiveMapComponent],
  templateUrl: './app.component.html', styleUrl: './app.component.css', changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  private readonly astronomy = inject(AstronomyService);
  readonly now = signal(new Date());
  readonly query = signal('');
  readonly showPlaces = signal(false);
  readonly locationResults = signal<City[]>([]);
  readonly lookupStatus = signal<LookupStatus>('idle');
  readonly prayerMode = signal(false);
  readonly skyImmersive = signal(false);
  readonly liveMapOpen = signal(false);
  readonly observatoryOpen = signal(false);
  readonly navigation = signal<'idle' | 'loading' | 'error'>('idle');
  private readonly locations = inject(LocationService);
  readonly selected = this.locations.selected;
  readonly sun = computed(() => this.astronomy.sun(this.now(), this.selected()));
  readonly moon = computed(() => this.astronomy.moon(this.now(), this.selected()));
  readonly prayers = computed(() => this.astronomy.prayerTimes(this.now(), this.selected()));
  readonly phaseName = computed(() => this.astronomy.phaseName(this.moon().phase));
  readonly sunAltitudeDeg = computed(() => this.sun().altitude * 180 / Math.PI);
  readonly moonAltitudeDeg = computed(() => this.moon().altitude * 180 / Math.PI);
  readonly localSkyTime = computed(() => {
    try {
      return new Intl.DateTimeFormat('fr-FR', {
        timeZone: this.selected().timezone,
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).format(this.now());
    } catch {
      return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(this.now());
    }
  });
  readonly daylight = computed(() => Math.round(this.sun().dayLength / 60000));
  readonly isNight = computed(() => {
    const now = this.now().getTime();
    const { sunrise, sunset } = this.sun();
    if (!Number.isFinite(+sunrise + +sunset)) return this.daylight() === 0;
    return now < sunrise.getTime() || now >= sunset.getTime();
  });
  readonly themeLabel = computed(() => this.isNight() ? 'Mode nuit' : 'Mode jour');
  readonly sunProgress = computed(() => {
    const { sunrise, sunset } = this.sun(); const value = (this.now().getTime() - sunrise.getTime()) / (sunset.getTime() - sunrise.getTime());
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value * 100)) : 50;
  });
  readonly moonStyle = computed(() => ({ '--phase': `${this.moon().phase * 360}deg` }));
  readonly dateLabel = computed(() => new Intl.DateTimeFormat('fr-FR', {
    timeZone: this.selected().timezone, weekday: 'long', day: 'numeric', month: 'long'
  }).format(this.now()));
  private searchTimer?: number;
  private searchAbort?: AbortController;

  constructor() {
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.navigation.set(event.url.startsWith('/observatoire') ? 'loading' : 'idle');
      } else if (event instanceof NavigationError && event.url.startsWith('/observatoire')) {
        this.navigation.set('error');
      } else if (event instanceof NavigationEnd || event instanceof NavigationCancel) {
        this.navigation.set('idle');
      }
    });
    inject(DestroyRef).onDestroy(() => {
      window.clearTimeout(this.searchTimer);
      this.searchAbort?.abort();
    });
    effect(onCleanup => { const timer = window.setInterval(() => this.now.set(new Date()), 60_000); onCleanup(() => clearInterval(timer)); });
    effect(onCleanup => {
      if (!this.skyImmersive() && !this.liveMapOpen() && !this.observatoryOpen()) return;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      onCleanup(() => { document.body.style.overflow = previousOverflow; });
    });
  }

  pick(city: City): void { this.selected.set(city); this.query.set(''); this.locationResults.set([]); this.lookupStatus.set('idle'); this.showPlaces.set(false); }
  setView(id: string): void { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  openSkyImmersive(): void { this.skyImmersive.set(true); }
  closeSkyImmersive(): void { this.skyImmersive.set(false); }
  openLiveMap(dialog: HTMLDialogElement): void {
    this.showPlaces.set(false);
    this.liveMapOpen.set(true);
    dialog.showModal();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.skyImmersive()) this.closeSkyImmersive();
  }

  skyX(azimuth: number): number {
    return Math.max(2.5, Math.min(97.5, (azimuth % 360) / 360 * 100));
  }

  skyY(altitudeRadians: number): number {
    const altitude = altitudeRadians * 180 / Math.PI;
    if (altitude < 0) return 87;
    return 76 - Math.min(90, altitude) / 90 * 60;
  }

  horizonLabel(altitudeRadians: number): string {
    const altitude = altitudeRadians * 180 / Math.PI;
    if (altitude > 2) return 'au-dessus de l’horizon';
    if (altitude >= -2) return 'sur l’horizon';
    return 'sous l’horizon';
  }

  compassDirection(azimuth: number): string {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    return directions[Math.round((azimuth % 360) / 45) % 8];
  }

  formatSkyTime(date: Date | null): string {
    return this.astronomy.formatTime(date, this.selected().timezone);
  }
  formatDuration(total: number): string { return this.astronomy.formatDuration(total); }

  searchCity(value: string): void {
    this.query.set(value);
    window.clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    if (value.trim().length < 2) { this.locationResults.set([]); this.lookupStatus.set('idle'); return; }
    this.lookupStatus.set('loading');
    this.searchTimer = window.setTimeout(() => void this.lookupCity(value), 320);
  }

  private async lookupCity(query: string): Promise<void> {
    const request = new AbortController();
    this.searchAbort = request;
    try {
      const cities = await this.locations.cities(query, request.signal);
      if (request.signal.aborted) return;
      this.locationResults.set(cities);
      this.lookupStatus.set('idle');
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.locationResults.set([]);
      this.lookupStatus.set('error');
    }
  }
}


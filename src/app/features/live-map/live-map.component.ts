import {
  ChangeDetectionStrategy, Component, ElementRef, HostListener, OnDestroy,
  afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Temporal } from '@js-temporal/polyfill';
import { AstronomyService } from '../../core/astronomy.service';
import { LocationService } from '../../core/location.service';
import type { CesiumScene } from '../observatory/cesium-scene';
import { Location } from '../../models/astronomy.models';
import { bodies, currentSky, dailySky, Layers, nextCrossing, SkyFrame, Star } from './live-ephemeris';
import { MapController } from './map-controller';
import { BaseMap } from './map-view';
import { PlaceResult, parseCoordinates, placeAt, searchPlaces } from './place-search';

@Component({
  selector: 'app-live-map',
  imports: [DecimalPipe],
  providers: [MapController],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './live-map.component.html',
  styleUrl: './live-map.component.css'
})
export class LiveMapComponent implements OnDestroy {
  readonly observatory = input<CesiumScene>();
  readonly location = input.required<Location>();
  readonly locationChange = output<Location>();
  readonly dismiss = output<void>();
  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
  private readonly chart = viewChild.required<ElementRef<HTMLCanvasElement>>('chart');
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly astronomy = inject(AstronomyService);
  private readonly locations = inject(LocationService);
  readonly map = inject(MapController);
  readonly controls = computed(() => this.observatory() ?? this.map);

  readonly time = signal(Date.now());
  readonly mode = signal<'live' | 'play' | 'pause'>('live');
  readonly speed = signal(360);
  readonly reverse = signal(false);
  readonly speeds = [1, 10, 60, 300, 360, 600, 1800, 3600];
  readonly utc = computed(() => new Date(this.time()).toISOString().slice(0, 19).replace('T', ' '));
  readonly local = computed(() => Temporal.Instant.fromEpochMilliseconds(this.time())
    .toZonedDateTimeISO(this.location().timezone));
  readonly date = computed(() => this.local().toPlainDate().toString());
  readonly clock = computed(() => this.local().toPlainTime().toString({ smallestUnit: 'second' }));
  readonly day = computed(() => dailySky(this.date(), this.location()));
  readonly sky = computed(() => currentSky(this.time(), this.day()));
  readonly phase = computed(() => this.astronomy.phaseName(this.sky().phase));
  readonly light = computed(() => this.astronomy.photographicLight(new Date(this.time()), this.location()));
  readonly layers = signal<Layers>({ sun: true, moon: true, sunPath: true, moonPath: true });
  readonly frame = computed<SkyFrame>(() => ({
    time: this.time(), place: this.location(), sky: this.sky(), day: this.day(), layers: this.layers()
  }));
  readonly trackingOptions = ([
    { body: 'sun', rising: true, label: 'Lever du Soleil' },
    { body: 'sun', rising: false, label: 'Coucher du Soleil' },
    { body: 'moon', rising: true, label: 'Lever de la Lune' },
    { body: 'moon', rising: false, label: 'Coucher de la Lune' }
  ] as const).map(option => {
    const { body, rising } = option;
    // Search beyond local midnight only when today's events are exhausted.
    // Keep long searches at polar latitudes out of the playback loop.
    const later = computed(() => nextCrossing(body, rising, this.day().end, this.day().site));
    const crossing = computed(() => {
      const now = this.time();
      return this.day()[body].events.find(e => e.rising === rising && e.time > now) ?? later();
    });
    return { ...option, crossing };
  });
  readonly bodies = bodies;
  readonly labels = { sun: 'Soleil', moon: 'Lune' };
  readonly pathKeys = { sun: 'sunPath', moon: 'moonPath' } as const;
  readonly mapTypes: { value: BaseMap; label: string }[] = [
    { value: 'roadmap', label: 'Carte' }, { value: 'satellite', label: 'Satellite' },
    { value: 'hybrid', label: 'Hybride' }, { value: 'terrain', label: 'Terrain' }
  ];
  readonly panel = signal<Star | null>(null);
  readonly settings = signal(false);
  readonly compact = signal(false);
  readonly fullscreen = signal(false);
  readonly canFullscreen = document.fullscreenEnabled;
  readonly results = signal<PlaceResult[]>([]);
  readonly busy = signal(false);
  readonly message = signal('');
  private readonly dateFormat = computed(() => new Intl.DateTimeFormat('fr-FR', {
    timeZone: this.location().timezone, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
  }));
  readonly ticks = computed(() => {
    const day = this.day();
    return Array.from({ length: 5 }, (_, i) => this.hour(day.start + i * (day.end - day.start) / 4));
  });
  private lookup?: AbortController;
  private playback?: number;
  private liveTimer?: number;
  private lastTick = 0;
  private fraction = 0;

  constructor() {
    afterNextRender(() => {
      const select = (lat: number, lng: number) => this.choose(placeAt(lat, lng));
      const scene = this.observatory();
      const surface = this.surface().nativeElement;
      if (scene) scene.start(surface, this.frame(), select);
      else this.map.start(surface, this.chart().nativeElement, this.frame(), select);
      this.liveTimer = window.setInterval(() => {
        if (this.mode() === 'live' && !document.hidden) this.time.set(Date.now());
      }, 1000);
    });
    effect(() => {
      const frame = this.frame();
      const controls = this.controls();
      untracked(() => controls.update(frame));
    });
  }

  follow(body: Star | null) {
    if (body && !this.layers()[body]) this.toggleLayer(body);
    this.observatory()?.follow(body);
    this.settings.set(false);
    this.panel.set(null);
  }

  chooseTracking(value: string) {
    if (value === 'sun' || value === 'moon') this.follow(value);
    else if (!value) this.follow(null);
    else {
      const option = this.trackingOptions[Number(value)];
      const event = option?.crossing();
      if (!event || !this.inRange(event.time)) {
        this.controls().notice.set('Aucun événement trouvé dans la période de simulation.');
        return;
      }
      this.seek(event.time);
      this.follow(option.body);
      this.controls().notice.set(option.label + ' · ' + this.eventDate(event.time) + ' · Lecture pour suivre l’astre');
    }
  }

  retry() {
    const obs = this.observatory();
    if (obs) obs.retry();
    else this.map.switchTo('libre');
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    const obs = this.observatory();
    if (!obs || this.fullscreen()) return;
    if (obs.photo()) obs.photograph();
    else if (this.settings()) this.settings.set(false);
    else if (this.panel()) this.panel.set(null);
    else if (this.results().length || this.busy()) this.clearSearch();
    else this.dismiss.emit();
  }

  @HostListener('document:visibilitychange')
  onVisibility() {
    if (!document.hidden && this.mode() === 'live') this.time.set(Date.now());
    this.lastTick = performance.now();
  }

  @HostListener('document:fullscreenchange')
  onFullscreen() { this.fullscreen.set(document.fullscreenElement === this.element.nativeElement); }

  async toggleFullscreen() {
    try {
      if (this.fullscreen()) await document.exitFullscreen();
      else await this.element.nativeElement.requestFullscreen();
    } catch {
      this.message.set('Le navigateur a refusé le plein écran.');
    }
  }

  togglePanel(body: Star) {
    this.panel.update(current => current === body ? null : body);
    this.settings.set(false);
  }

  toggleLayer(layer: keyof Layers) {
    this.layers.update(current => ({ ...current, [layer]: !current[layer] }));
    if (this.observatory()?.tracking() === layer && !this.layers()[layer]) this.follow(null);
  }

  hour(time: number | null) { return this.astronomy.formatTime(time, this.location().timezone); }
  eventDate(time: number) { return this.dateFormat().format(time); }
  interval(from: number | null, to: number | null) {
    return from === null || to === null ? '—' : this.hour(from) + ' – ' + this.hour(to);
  }
  duration(minutes: number) { return this.astronomy.formatDuration(minutes); }

  setDate(value: string) {
    if (!value || value < '1900-01-01' || value > '2100-12-31') return;
    const { year, month, day } = Temporal.PlainDate.from(value);
    this.seek(this.local().with({ year, month, day }).epochMilliseconds);
  }

  setHour(value: string) {
    if (value) this.seek(this.local().withPlainTime(value).epochMilliseconds);
  }

  nextDay(delta: number) { this.seek(this.local().add({ days: delta }).epochMilliseconds); }

  private inRange(time: number) {
    const year = Temporal.Instant.fromEpochMilliseconds(time).toZonedDateTimeISO(this.location().timezone).year;
    return year >= 1900 && year <= 2100;
  }

  seek(time: number) {
    this.pause();
    if (this.inRange(time)) this.time.set(time);
  }

  pause() {
    if (this.playback !== undefined) cancelAnimationFrame(this.playback);
    this.playback = undefined;
    this.mode.set('pause');
  }

  live() {
    this.pause();
    this.reverse.set(false);
    this.time.set(Date.now());
    this.mode.set('live');
  }

  play(reverse = false) {
    this.pause();
    this.reverse.set(reverse);
    this.mode.set('play');
    this.lastTick = performance.now();
    this.fraction = 0;
    const tick = (now: number) => {
      const elapsed = now - this.lastTick;
      if (elapsed >= 1000 / 30) {
        const advance = this.fraction + elapsed * this.speed() * (reverse ? -1 : 1);
        const next = this.time() + Math.trunc(advance);
        this.fraction = advance - Math.trunc(advance);
        if ((next < this.day().start || next >= this.day().end) && !this.inRange(next)) {
          this.pause();
          return;
        }
        this.time.set(next);
        this.lastTick = now;
      }
      this.playback = requestAnimationFrame(tick);
    };
    this.playback = requestAnimationFrame(tick);
  }

  clearSearch() {
    this.lookup?.abort();
    this.results.set([]);
    this.message.set('');
    this.busy.set(false);
  }

  choose(place: Location) {
    this.clearSearch();
    this.settings.set(false);
    this.locationChange.emit(place);
  }

  async search(query: string) {
    this.clearSearch();
    if (query.trim().length < 2) return;
    this.lookup = new AbortController();
    const { signal } = this.lookup;
    this.busy.set(true);
    try {
      const coordinates = parseCoordinates(query);
      if (coordinates) {
        this.choose(coordinates);
        return;
      }
      const results = this.observatory()
        ? (await this.locations.cities(query, signal)).map(place => ({ label: place.label, place }))
        : await searchPlaces(query.trim(), this.map.provider() !== 'libre', signal);
      if (signal.aborted) return;
      this.results.set(results);
      if (!results.length) this.message.set('Aucun lieu trouvé.');
    } catch (error) {
      if (!signal.aborted) this.message.set(error instanceof RangeError
        ? 'Latitude comprise entre −90 et 90, longitude entre −180 et 180.'
        : 'Recherche indisponible. Sélectionnez un point sur la carte.');
    } finally {
      if (!signal.aborted) this.busy.set(false);
    }
  }

  locate() {
    this.clearSearch();
    if (!navigator.geolocation) {
      this.message.set('Géolocalisation indisponible.');
      return;
    }
    this.lookup = new AbortController();
    const { signal } = this.lookup;
    this.busy.set(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (!signal.aborted) this.choose({
        ...placeAt(coords.latitude, coords.longitude, 'Ma position'), elevation: coords.altitude ?? undefined
      });
    }, error => {
      if (signal.aborted) return;
      this.busy.set(false);
      this.message.set(error.code === 1 ? 'Accès à la position refusé.' : 'Position GPS indisponible.');
    }, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 });
  }

  ngOnDestroy() {
    this.lookup?.abort();
    window.clearInterval(this.liveTimer);
    this.pause();
  }
}

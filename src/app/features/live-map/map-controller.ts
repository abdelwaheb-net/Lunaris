import { computed, Injectable, NgZone, inject, signal } from '@angular/core';
import { SkyFrame } from './live-ephemeris';
import { BaseMap, configureGoogle, googleView, libreView, MapHost, MapView, Provider } from './map-view';
import { globeView } from './globe-view';
import { LibreStyle, mapStyles, readStyle, rememberStyle, StyleChoice } from './map-styles';

type MapsWindow = Window & { gm_authFailure?: () => void };

// One active renderer per dialog. Each switch invalidates all callbacks of the previous map.
@Injectable()
export class MapController {
  private readonly zone = inject(NgZone);
  readonly provider = signal<Provider>('libre');
  readonly style = signal<BaseMap>('roadmap');
  readonly mapStyles = mapStyles;
  readonly libreChoice = signal<StyleChoice>('voyager');
  readonly activeStyle = signal<LibreStyle>('voyager');
  readonly activeTitle = computed(() => mapStyles.find(item => item.id === this.activeStyle())?.title);
  readonly loading = signal(true);
  readonly notice = signal('');
  readonly heading = signal(0);
  readonly failed = signal(false);
  private view?: MapView;
  private surface!: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private select!: MapHost['select'];
  private frame!: SkyFrame;
  private observer?: ResizeObserver;
  private session?: AbortController;
  private timeout?: number;
  private readonly previousAuth = (window as MapsWindow).gm_authFailure;
  private readonly authFailure = () => {
    this.previousAuth?.();
    if (this.provider() !== 'libre') this.switchTo('libre', 'Clé Google refusée. Affichage avec MapLibre.');
  };

  start(surface: HTMLElement, canvas: HTMLCanvasElement, frame: SkyFrame, select: MapHost['select']) {
    this.surface = surface;
    this.canvas = canvas;
    this.frame = frame;
    this.select = select;
    this.libreChoice.set(readStyle());
    (window as MapsWindow).gm_authFailure = this.authFailure;
    this.zone.runOutsideAngular(() => {
      this.observer = new ResizeObserver(() => this.view?.resize());
      this.observer.observe(surface);
    });
    this.switchTo('libre');
  }

  update(frame: SkyFrame) {
    this.frame = frame;
    this.zone.runOutsideAngular(() => this.view?.update(frame));
  }

  switchTo(provider: Provider, message = '') {
    this.session?.abort();
    this.view = undefined;
    window.clearTimeout(this.timeout);
    this.session = new AbortController();
    const signal = this.session.signal;
    this.surface.replaceChildren();
    this.canvas.width = 0;
    this.zone.run(() => {
      this.provider.set(provider);
      this.heading.set(0);
      this.notice.set(message);
      this.loading.set(true);
      this.failed.set(false);
    });
    const failure = () => {
      if (signal.aborted) return;
      if (provider === 'globe') {
        this.switchTo('libre', '3D indisponible. Affichage avec MapLibre.');
      } else if (provider === 'google') {
        this.switchTo('libre', 'Google Maps indisponible. Affichage avec MapLibre.');
      } else {
        window.clearTimeout(this.timeout);
        this.zone.run(() => {
          this.failed.set(true);
          this.notice.set('Fond de carte indisponible. Vérifiez la connexion et WebGL.');
          this.loading.set(false);
        });
      }
    };
    this.zone.runOutsideAngular(async () => {
      this.timeout = window.setTimeout(failure, provider === 'google' ? 15_000 : 30_000);
      try {
        if (provider === 'google' && !await configureGoogle(signal)) {
          if (!signal.aborted) this.switchTo('libre');
          return;
        }
        if (signal.aborted) return;
        const host: MapHost = {
          surface: this.surface, canvas: this.canvas, initial: this.frame, signal, failure,
          select: (lat, lng) => {
            if (!signal.aborted) this.zone.run(() => this.select(lat, lng));
          },
          heading: value => {
            if (!signal.aborted) this.heading.set((Math.round(value) + 360) % 360);
          },
          ready: () => {
            if (signal.aborted || (!this.loading() && !this.failed())) return;
            window.clearTimeout(this.timeout);
            this.zone.run(() => {
              if (this.failed()) this.notice.set('');
              this.loading.set(false);
              this.failed.set(false);
            });
          }
        };
        const view = await (provider === 'globe' ? globeView(host) :
          provider === 'google' ? googleView(host, this.style()) : libreView(host, this.libreChoice, (active, warning) => {
            if (signal.aborted) return;
            this.activeStyle.set(active);
            if (warning) this.notice.set(warning);
          }));
        if (signal.aborted) return;
        this.view = view;
        view.update(this.frame);
      } catch (error) {
        if (!signal.aborted) console.error(`[Lunaris] Initialisation ${provider}`, error);
        failure();
      }
    });
  }

  setStyle(type: BaseMap) {
    this.style.set(type);
    this.view?.style?.(type);
  }

  chooseBasemap(choice: StyleChoice) {
    this.libreChoice.set(choice);
    rememberStyle(choice);
    this.notice.set('');
    this.zone.runOutsideAngular(() => this.view?.basemap?.(choice));
  }

  zoom(delta: number) { this.view?.zoom(delta); }
  rotate(degrees: number) { this.view?.rotate((degrees + 360) % 360); }
  tilt(delta: number) { this.view?.tilt(delta); }
  center() { this.view?.center(); }
  aim(azimuth: number) { this.view?.aim?.(azimuth); }

  ngOnDestroy() {
    this.session?.abort();
    window.clearTimeout(this.timeout);
    this.observer?.disconnect();
    const target = window as MapsWindow;
    if (target.gm_authFailure === this.authFailure) target.gm_authFailure = this.previousAuth;
  }
}

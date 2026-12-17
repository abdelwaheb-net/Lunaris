import { Injectable, OnDestroy, signal } from '@angular/core';
import {
  Cartesian2, Cartesian3, Cartographic, Color, EllipsoidTerrainProvider, HeadingPitchRange,
  JulianDate, Math as GeoMath, Matrix4, PerspectiveFrustum, ScreenSpaceEventType, ShadowMode, Viewer
} from 'cesium';
import { SkyFrame, Star } from '../live-map/live-ephemeris';
import { Background, backgrounds, imagery, localEarth, PublicTerrain } from './earth-layers';
import { CameraMode, celestialFrame, layerLabels, SceneLayers, SkyGeometry, topocentric } from './sky-geometry';

const deg = GeoMath.toDegrees;
const rad = GeoMath.toRadians;
const clamp = GeoMath.clamp;
const north = (angle: number) => ((angle % 360) + 360) % 360;
const eyeLevel = 1.8;

@Injectable()
export class CesiumScene implements OnDestroy {
  readonly backgrounds = backgrounds;
  readonly layerKeys = Object.keys(layerLabels) as (keyof SceneLayers)[];
  readonly layerLabels = layerLabels;
  readonly background = signal<Background>('earth');
  readonly mode = signal<CameraMode>('globe');
  readonly heading = signal(0);
  readonly tracking = signal<Star | null>(null);
  readonly height = signal<number | null>(null);
  readonly cameraHeight = signal(0);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly notice = signal('');
  readonly photo = signal(false);
  readonly layers = signal<SceneLayers>({
    atmosphere: true, stars: true, lighting: true, shadows: false, terrain: false, info: true,
    terminator: true, subpoints: true, geography: false, cardinals: true,
    azimuth: false, equator: false, ecliptic: false
  });
  // This raster is a dated snapshot, independent of the continuously advancing sky.
  readonly snapshot = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);

  private surface!: HTMLElement;
  private frame!: SkyFrame;
  private select!: (lat: number, lng: number) => void;
  private viewer?: Viewer;
  private geometry?: SkyGeometry;
  private terrain?: PublicTerrain;
  private listeners?: AbortController;
  private readonly cleanup: (() => void)[] = [];
  private removeImageryError?: () => void;
  private position = new Cartesian3();
  private groundHeight?: number;
  private pitch = 10;
  private yaw = 0;
  private field = 60;
  private scheduled = 0;
  private busyTimer?: number;
  private dirty = true;
  private recenter = true;

  start(surface: HTMLElement, frame: SkyFrame, select: (lat: number, lng: number) => void) {
    this.surface = surface;
    this.frame = frame;
    this.select = select;
    this.retry();
  }

  retry() {
    this.release();
    this.failed.set(false);
    this.loading.set(true);
    this.notice.set('');
    try {
      // Explicitly suppress every ion-backed default, including the hidden base layer.
      const viewer = this.viewer = new Viewer(this.surface, {
        baseLayer: false, baseLayerPicker: false, terrainProvider: new EllipsoidTerrainProvider(),
        geocoder: false, homeButton: false, navigationHelpButton: false,
        fullscreenButton: false, sceneModePicker: false, animation: false, timeline: false,
        infoBox: false, selectionIndicator: false, scene3DOnly: true, showRenderLoopErrors: false,
        shouldAnimate: false, automaticallyTrackDataSourceClocks: false,
        requestRenderMode: true, maximumRenderTimeChange: Infinity, targetFrameRate: 60
      });
      this.geometry = new SkyGeometry(viewer);
      this.listeners = new AbortController();
      const { signal } = this.listeners;
      const { scene, camera } = viewer;
      viewer.clock.canAnimate = false;
      viewer.clock.currentTime = JulianDate.fromDate(new Date(this.frame.time));
      viewer.resolutionScale = 1;
      scene.globe.baseColor = Color.fromCssColorString('#142645');
      scene.globe.maximumScreenSpaceError = 2.5;
      scene.globe.preloadAncestors = false;
      scene.globe.preloadSiblings = false;
      scene.globe.depthTestAgainstTerrain = true;
      scene.globe.dynamicAtmosphereLighting = true;
      scene.globe.dynamicAtmosphereLightingFromSun = true;
      scene.screenSpaceCameraController.minimumZoomDistance = 3;
      scene.screenSpaceCameraController.maximumZoomDistance = 55_000_000;
      viewer.imageryLayers.addImageryProvider(localEarth());
      this.setBackground(this.background());
      this.applyTerrain();
      this.setOrigin();
      this.recenter = true;
      this.dirty = true;
      this.bindInput(viewer, signal);
      const resize = new ResizeObserver(() => {
        if (signal.aborted) return;
        viewer.resize();
        scene.requestRender();
      });
      resize.observe(this.surface);
      let lastRead = -Infinity;
      this.cleanup.push(
        () => resize.disconnect(),
        scene.renderError.addEventListener(() => this.fail('Erreur de rendu 3D. Réinitialisez la scène.')),
        scene.globe.tileLoadProgressEvent.addEventListener((count: number) => {
          if (count === 0) {
            this.loading.set(false);
            this.readTerrain();
          }
        }),
        scene.postRender.addEventListener(() => {
          const now = performance.now();
          if (now - lastRead < 80 && !scene.globe.tilesLoaded) return;
          lastRead = now;
          this.heading.set(north(Math.round(deg(camera.heading))));
          this.cameraHeight.set(Math.round(camera.positionCartographic.height));
          if (this.terrain) this.readTerrain();
        })
      );
      scene.canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        this.fail('Contexte WebGL perdu. Vous pouvez réinitialiser la scène.');
      }, { signal });
      scene.canvas.addEventListener('webglcontextrestored', () => this.retry(), { signal });
      this.schedule();
    } catch {
      this.release();
      this.fail('Initialisation impossible. Vérifiez WebGL, l’accélération graphique et les fichiers Cesium.');
    }
  }

  private fail(message: string) {
    if (this.viewer) this.viewer.useDefaultRenderLoop = false;
    this.failed.set(true);
    this.loading.set(false);
    this.notice.set(message);
  }

  setBackground(type: Background) {
    this.background.set(type);
    const viewer = this.viewer;
    if (!viewer) return;
    this.removeImageryError?.();
    this.removeImageryError = undefined;
    const list = viewer.imageryLayers;
    while (list.length > 1) list.remove(list.get(1));
    if (type !== 'local') {
      const provider = imagery(type, this.snapshot);
      let errors = 0;
      this.removeImageryError = provider.errorEvent.addEventListener(() => {
        if (++errors !== 3) return;
        queueMicrotask(() => {
          if (this.viewer !== viewer || this.background() !== type) return;
          this.setBackground('local');
          this.notice.set('Imagerie indisponible. Affichage du globe Natural Earth local.');
        });
      });
      list.addImageryProvider(provider);
    }
    this.loading.set(true);
    window.clearTimeout(this.busyTimer);
    this.busyTimer = window.setTimeout(() => this.loading.set(false), 10_000);
    this.schedule();
  }

  toggle(key: keyof SceneLayers) {
    this.layers.update(current => ({ ...current, [key]: !current[key] }));
    if (key === 'terrain') {
      this.applyTerrain();
      this.setOrigin();
      this.recenter = true;
    }
    this.dirty = true;
    this.schedule();
  }

  private applyTerrain() {
    const viewer = this.viewer;
    if (!viewer) return;
    this.terrain?.destroy();
    this.terrain = undefined;
    if (this.layers().terrain && Math.abs(this.frame.place.latitude) > 85.05) {
      this.layers.update(value => ({ ...value, terrain: false }));
      this.notice.set('Hors couverture du relief Mercator. Utilisation de l’ellipsoïde.');
    }
    if (this.layers().terrain) {
      const terrain = new PublicTerrain(() => {
        if (this.terrain !== terrain) return;
        this.toggle('terrain');
        this.notice.set('Relief indisponible. Retour à l’ellipsoïde WGS84.');
      });
      this.terrain = terrain;
    }
    viewer.terrainProvider = this.terrain?.provider ?? new EllipsoidTerrainProvider();
  }

  private readTerrain() {
    const place = this.frame.place;
    if (!this.terrain || !this.viewer) return;
    const height = this.viewer.scene.globe.getHeight(Cartographic.fromDegrees(place.longitude, place.latitude));
    if (height === undefined || !Number.isFinite(height)) return;
    if (this.groundHeight !== undefined && Math.abs(height - this.groundHeight) < .15) return;
    this.setOrigin(height);
    this.schedule();
  }

  private setOrigin(ground?: number) {
    const place = this.frame.place;
    this.groundHeight = ground;
    this.height.set(ground ?? place.elevation ?? null);
    // Keep the eye close to the *rendered* surface even on the fallback ellipsoid.
    this.position = Cartesian3.fromDegrees(place.longitude, place.latitude, (ground ?? 0) + eyeLevel);
    this.dirty = true;
  }

  update(frame: SkyFrame) {
    const before = this.frame;
    this.frame = frame;
    if (!before || before.place !== frame.place) {
      if (this.terrain && Math.abs(frame.place.latitude) > 85.05) this.applyTerrain();
      this.setOrigin();
      this.recenter = true;
    }
    if (!before || before.day !== frame.day || before.layers !== frame.layers) this.dirty = true;
    this.schedule();
  }

  private schedule() {
    if (!this.viewer || this.scheduled || this.failed()) return;
    this.scheduled = requestAnimationFrame(() => {
      this.scheduled = 0;
      try { this.draw(); }
      catch { this.fail('La scène a été interrompue. Réinitialisez le rendu 3D.'); }
    });
  }

  private draw() {
    const viewer = this.viewer;
    if (!viewer || this.failed()) return;
    const { scene, camera } = viewer;
    const mode = this.mode();
    const layers = this.layers();
    const frame = this.frame;
    const time = JulianDate.fromDate(new Date(frame.time));
    viewer.clock.currentTime = time;
    const sky = celestialFrame(time);
    const above = (body: Star) => mode !== 'ground' ||
      (frame.sky[body].altitude >= 0 && topocentric(this.position, sky[body]).altitude >= 0);
    if (scene.sun) scene.sun.show = frame.layers.sun && above('sun');
    if (scene.moon) scene.moon.show = frame.layers.moon && above('moon');
    if (scene.skyBox) scene.skyBox.show = layers.stars;
    if (scene.skyAtmosphere) scene.skyAtmosphere.show = layers.atmosphere;
    scene.globe.showGroundAtmosphere = layers.atmosphere;
    scene.globe.enableLighting = layers.lighting;
    viewer.shadows = layers.shadows && layers.lighting;
    viewer.terrainShadows = viewer.shadows ? ShadowMode.ENABLED : ShadowMode.DISABLED;
    scene.screenSpaceCameraController.enableInputs = mode !== 'ground';
    scene.screenSpaceCameraController.enableCollisionDetection = mode !== 'ground';
    if (camera.frustum instanceof PerspectiveFrustum) {
      camera.frustum.fov = rad(mode === 'ground' ? this.field : 60);
    }
    if (mode === 'ground') {
      const body = this.tracking();
      if (body) {
        const look = topocentric(this.position, sky[body]);
        this.yaw = look.azimuth;
        this.pitch = look.altitude;
      }
      camera.setView({
        destination: this.position,
        orientation: { heading: rad(this.yaw), pitch: rad(clamp(this.pitch, -89.99, 89.99)), roll: 0 }
      });
    } else if (this.recenter) {
      const aspect = scene.canvas.clientWidth / Math.max(1, scene.canvas.clientHeight);
      const narrow = Math.min(aspect, 1 / aspect);
      const angle = Math.atan(Math.tan(rad(30)) * Math.max(.1, narrow) * .67);
      const height = 6_378_137 * (1 / Math.sin(angle) - 1);
      camera.lookAt(this.position, mode === 'globe'
        ? new HeadingPitchRange(0, rad(-90), height)
        : new HeadingPitchRange(rad(this.yaw), rad(-42), 12_000));
      camera.lookAtTransform(Matrix4.IDENTITY);
    }
    this.recenter = false;
    viewer.entities.show = !this.photo();
    if (this.photo()) {
      scene.requestRender();
      return;
    }
    if (this.dirty) {
      this.geometry?.rebuild(frame, this.position, mode, layers);
      this.dirty = false;
    }
    this.geometry?.update(frame, this.position, mode, layers, sky);
    scene.requestRender();
  }

  changeMode(mode: CameraMode) {
    this.mode.set(mode);
    this.tracking.set(null);
    this.pitch = 10;
    this.field = 60;
    this.yaw = this.frame.sky.sun.altitude >= 0 ? this.frame.sky.sun.azimuth : this.frame.sky.moon.azimuth;
    this.dirty = true;
    this.center();
  }

  center() {
    if (this.mode() === 'ground' && !this.tracking()) {
      this.pitch = 10;
      this.field = 60;
    }
    this.recenter = true;
    this.schedule();
  }

  follow(body: Star | null) {
    if (body && this.mode() !== 'ground') this.changeMode('ground');
    this.tracking.set(body);
    this.schedule();
  }

  photograph() {
    this.photo.update(value => !value);
    if (this.photo() && this.mode() !== 'ground') this.changeMode('ground');
    this.schedule();
  }

  zoom(delta: number) {
    const camera = this.viewer?.camera;
    if (!camera) return;
    if (this.mode() === 'ground') this.field = clamp(this.field * 1.25 ** -delta, 4, 110);
    else camera.zoomIn(delta * Math.max(1, camera.positionCartographic.height) * .32);
    this.schedule();
  }

  rotate(heading: number) { this.orient(heading, this.mode() === 'ground' ? this.pitch : deg(this.viewer?.camera.pitch ?? 0)); }
  tilt(delta: number) {
    if (this.mode() === 'ground') this.orient(this.yaw, this.pitch + delta);
    else this.orient(this.heading(), deg(this.viewer?.camera.pitch ?? 0) + delta);
  }

  private orient(yaw: number, pitch: number) {
    this.tracking.set(null);
    this.yaw = north(yaw);
    this.pitch = clamp(pitch, -89.9, 89.9);
    if (this.mode() !== 'ground') {
      this.viewer?.camera.setView({ orientation: { heading: rad(this.yaw), pitch: rad(this.pitch), roll: 0 } });
    }
    this.schedule();
  }

  private bindInput(viewer: Viewer, signal: AbortSignal) {
    const canvas = viewer.scene.canvas;
    const pointer = new Map<number, Cartesian2>();
    let moved = false;
    const pick = (x: number, y: number) => {
      const ray = viewer.camera.getPickRay(new Cartesian2(x, y));
      if (!ray) return;
      const point = viewer.scene.globe.pick(ray, viewer.scene);
      if (!point) return;
      const carto = Cartographic.fromCartesian(point);
      this.select(deg(carto.latitude), deg(carto.longitude));
    };
    viewer.screenSpaceEventHandler.removeInputAction(ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    viewer.screenSpaceEventHandler.removeInputAction(ScreenSpaceEventType.LEFT_CLICK);
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      if (!pointer.size) moved = false;
      pointer.set(e.pointerId, new Cartesian2(e.clientX, e.clientY));
      if (pointer.size > 1) moved = true;
      if (this.mode() === 'ground') canvas.setPointerCapture(e.pointerId);
    }, { signal });
    canvas.addEventListener('pointermove', e => {
      const prev = pointer.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      moved = true;
      if (this.mode() !== 'ground') return;
      const next = new Cartesian2(e.clientX, e.clientY);
      const other = [...pointer].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        this.field = clamp(this.field * Cartesian2.distance(prev, other) / Math.max(1, Cartesian2.distance(next, other)), 4, 110);
        this.schedule();
      } else {
        const scale = this.field / Math.max(canvas.clientHeight, canvas.clientWidth, 1);
        this.orient(this.yaw - dx * scale, this.pitch + dy * scale);
      }
      pointer.set(e.pointerId, next);
    }, { signal });
    canvas.addEventListener('pointerup', e => {
      if (!pointer.delete(e.pointerId) || moved) return;
      const bounds = canvas.getBoundingClientRect();
      pick(e.clientX - bounds.left, e.clientY - bounds.top);
    }, { signal });
    canvas.addEventListener('pointercancel', e => pointer.delete(e.pointerId), { signal });
    canvas.addEventListener('pointerleave', e => {
      if (!canvas.hasPointerCapture(e.pointerId)) pointer.delete(e.pointerId);
    }, { signal });
    canvas.addEventListener('wheel', e => {
      if (this.mode() !== 'ground') return;
      e.preventDefault();
      this.zoom(-Math.sign(e.deltaY));
    }, { signal, passive: false });
  }

  private release() {
    cancelAnimationFrame(this.scheduled);
    this.scheduled = 0;
    window.clearTimeout(this.busyTimer);
    this.listeners?.abort();
    this.cleanup.splice(0).forEach(remove => remove());
    this.removeImageryError?.();
    this.removeImageryError = undefined;
    this.terrain?.destroy();
    this.terrain = undefined;
    if (this.viewer && !this.viewer.isDestroyed()) this.viewer.destroy();
    this.viewer = undefined;
    this.geometry = undefined;
    this.surface?.replaceChildren();
  }

  ngOnDestroy() { this.release(); }
}

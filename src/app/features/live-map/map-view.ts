import maplibregl from 'maplibre-gl';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { Location } from '../../models/astronomy.models';
import { SkyFrame } from './live-ephemeris';
import { drawChart, Projection } from './sky-overlay';
import { addRelief, basemap, LibreStyle, resolveStyle, StyleChoice } from './map-styles';

export type Provider = 'google' | 'libre' | 'globe';
export type BaseMap = 'roadmap' | 'hybrid' | 'satellite' | 'terrain';
export interface MapHost {
  surface: HTMLElement;
  canvas: HTMLCanvasElement;
  initial: SkyFrame;
  signal: AbortSignal;
  select(lat: number, lng: number): void;
  heading(value: number): void;
  ready(): void;
  failure(): void;
}
export interface MapView {
  update(frame: SkyFrame): void;
  zoom(delta: number): void;
  rotate(degrees: number): void;
  tilt(delta: number): void;
  center(): void;
  resize(): void;
  style?(type: BaseMap): void;
  basemap?(choice: StyleChoice): void;
  aim?(azimuth: number): void;
}

let configured = false;
export async function configureGoogle(signal: AbortSignal): Promise<boolean> {
  if (configured) return true;
  const response = await fetch('config/google-maps.json', { signal, cache: 'no-store' });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return false;
  const config: { apiKey?: string } = await response.json();
  signal.throwIfAborted();
  const key = config.apiKey?.trim();
  if (!key || key === 'VOTRE_CLE_GOOGLE_MAPS') return false;
  setOptions({ key, v: 'weekly', language: 'fr' });
  configured = true;
  return true;
}

export function coordinates(place: Location) {
  return { lat: place.latitude, lng: place.longitude };
}

function chart(host: MapHost, projection: () => Projection | undefined, center: (p: Location) => void) {
  let frame = host.initial;
  let request = 0;
  function draw() {
    if (request || host.signal.aborted) return;
    request = requestAnimationFrame(() => {
      request = 0;
      const camera = projection();
      if (camera) drawChart(host.canvas, camera, frame);
    });
  }
  host.signal.addEventListener('abort', () => cancelAnimationFrame(request), { once: true });
  return {
    draw,
    center() { center(frame.place); },
    update(next: SkyFrame) {
      if (frame.place !== next.place) center(next.place);
      frame = next;
      draw();
    }
  };
}

export async function googleView(host: MapHost, style: BaseMap): Promise<MapView> {
  const [{ Map, OverlayView, RenderingType }, { ColorScheme }] =
    await Promise.all([importLibrary('maps'), importLibrary('core')]);
  host.signal.throwIfAborted();
  const map = new Map(host.surface, {
    center: coordinates(host.initial.place), zoom: 13, minZoom: 3, mapTypeId: style,
    renderingType: RenderingType.VECTOR, colorScheme: ColorScheme.DARK,
    disableDefaultUI: true, gestureHandling: 'greedy', clickableIcons: false,
    headingInteractionEnabled: true, tiltInteractionEnabled: true, isFractionalZoomEnabled: true
  });
  const overlay = new OverlayView();
  const layer = chart(host, () => {
    const projection = overlay.getProjection();
    if (!projection) return undefined;
    return {
      worldSize: 256 * 2 ** (map.getZoom() ?? 13),
      project: (lat, lng) => projection.fromLatLngToContainerPixel({ lat, lng })
    };
  }, p => map.setCenter(coordinates(p)));
  overlay.onAdd = () => layer.draw();
  overlay.draw = layer.draw;
  overlay.onRemove = () => {};
  overlay.setMap(map);
  const listeners = [
    map.addListener('click', (e: google.maps.MapMouseEvent) => {
      if (e.latLng) host.select(e.latLng.lat(), e.latLng.lng());
    }),
    map.addListener('heading_changed', () => host.heading(map.getHeading() ?? 0)),
    ...['bounds_changed', 'tilt_changed', 'heading_changed'].map(name => map.addListener(name, layer.draw)),
    google.maps.event.addListenerOnce(map, 'tilesloaded', host.ready)
  ];
  host.signal.addEventListener('abort', () => {
    listeners.forEach(listener => listener.remove());
    overlay.setMap(null);
    map.unbindAll();
    host.surface.replaceChildren();
  }, { once: true });
  return {
    ...layer,
    zoom: delta => map.setZoom((map.getZoom() ?? 13) + delta),
    rotate: degrees => map.setHeading(degrees),
    tilt: delta => map.setTilt(Math.max(0, Math.min(67, (map.getTilt() ?? 0) + delta))),
    style: type => map.setMapTypeId(type),
    resize: () => { google.maps.event.trigger(map, 'resize'); layer.draw(); }
  };
}

export async function libreView(
  host: MapHost, preference: () => StyleChoice, onStyle: (style: LibreStyle, warning?: string) => void
): Promise<MapView> {
  host.signal.throwIfAborted();
  let choice = preference();
  let altitude = host.initial.sky.sun.altitude;
  let requested = resolveStyle(choice, altitude);
  let active = requested;
  let styleReady = false;
  let tileErrors = 0;
  let degraded = false;
  let revision = 0;
  const map = new maplibregl.Map({
    container: host.surface, style: basemap(active),
    center: coordinates(host.initial.place), zoom: 12, minZoom: 2, maxPitch: 60,
    attributionControl: { compact: false }
  });
  onStyle(active);
  const layer = chart(host, () => {
    const center = map.getCenter().lng;
    return {
      worldSize: 512 * 2 ** map.getZoom(),
      palette: active === 'satellite' ? 'satellite' : active === 'dark-matter' ? 'dark' : 'light',
      project: (lat, lng) => map.project([lng + 360 * Math.round((center - lng) / 360), lat])
    };
  }, p => map.setCenter(coordinates(p)));

  function replaceStyle(next: LibreStyle, warning?: string) {
    // No camera fields in these styles. Keep the Map, interaction handlers,
    // observer and latest SkyFrame alive while MapLibre replaces its sources.
    revision++;
    active = next;
    styleReady = false;
    tileErrors = 0;
    degraded = false;
    onStyle(active, warning);
    map.setStyle(basemap(active), { diff: false });
  }

  map.on('style.load', () => {
    styleReady = true;
    if (active === 'terrain') {
      try { addRelief(map); }
      catch (error) { console.warn('[Lunaris] Relief indisponible', error); }
    }
    layer.draw();
    host.ready();
  });
  map.on('idle', () => { tileErrors = 0; });
  map.on('error', event => {
    if (host.signal.aborted) return;
    console.warn('[Lunaris] MapLibre', active, event.error, event);
    const source = 'sourceId' in event ? event.sourceId : undefined;
    // Once the style is usable, individual resource failures must not disable
    // the map or the independent astronomical canvas.
    if (styleReady) {
      if (source === 'relief') return;
      if (!source && !('tile' in event)) return;
      if (++tileErrors >= 3 && !degraded) {
        degraded = true;
        onStyle(active, 'Certaines données cartographiques sont indisponibles. Changez de fond ou réessayez.');
      }
      return;
    }
    const failedRevision = revision;
    queueMicrotask(() => {
      if (host.signal.aborted || failedRevision !== revision || styleReady) return;
      if (active !== 'osm') {
        replaceStyle('osm', 'Fond indisponible. Affichage de la carte OpenStreetMap.');
      } else {
        // The raster style itself is local. Keep the astronomical overlay
        // usable even if the remote tile service cannot respond.
        onStyle(active, 'Tuiles OpenStreetMap indisponibles. Les données astronomiques restent accessibles.');
      }
    });
  });
  map.on('click', event => {
    const { lat, lng } = event.lngLat.wrap();
    host.select(lat, lng);
  });
  map.on('move', layer.draw);
  map.on('rotate', () => host.heading(map.getBearing()));
  map.on('resize', layer.draw);
  host.signal.addEventListener('abort', () => map.remove(), { once: true });
  return {
    center: layer.center,
    basemap(next) {
      choice = next;
      requested = resolveStyle(choice, altitude);
      if (requested !== active || tileErrors || degraded || !styleReady) replaceStyle(requested);
    },
    update(frame) {
      altitude = frame.sky.sun.altitude;
      const next = resolveStyle(choice, altitude);
      // Do not repeatedly request a failed service on each LIVE tick.
      if (next !== requested) {
        requested = next;
        if (next !== active) replaceStyle(next);
      }
      layer.update(frame);
    },
    zoom: delta => map.zoomTo(map.getZoom() + delta),
    rotate: degrees => map.rotateTo(degrees),
    tilt: delta => map.easeTo({ pitch: Math.max(0, Math.min(60, map.getPitch() + delta)) }),
    resize: () => { map.resize(); layer.draw(); }
  };
}

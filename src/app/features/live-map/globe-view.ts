import { importLibrary } from '@googlemaps/js-api-loader';
import { Location } from '../../models/astronomy.models';
import { bodies, Direction, Star } from './live-ephemeris';
import { coordinates, MapHost, MapView } from './map-view';
import { colors, drawDisc } from './sky-overlay';

const radians = Math.PI / 180;
const earthRadius = 6_371_000;

// The native map projects all geometry. Translate a parallel ray from the
// observer's east/north/up basis to the current camera to avoid parallax when
// orbiting. 12 km is a rendering distance, not a celestial distance.
function cameraProjection(place: Location, camera: google.maps.LatLngAltitude) {
  const lat = place.latitude * radians;
  const lng = place.longitude * radians;
  const radius = earthRadius + camera.altitude;
  const horizontal = radius * Math.cos(camera.lat * radians);
  const x = horizontal * Math.cos(camera.lng * radians);
  const y = horizontal * Math.sin(camera.lng * radians);
  const z = radius * Math.sin(camera.lat * radians);
  return (p: Direction): google.maps.LatLngAltitudeLiteral => {
    const distance = 12_000;
    const h = distance * Math.cos(p.altitude * radians);
    const east = h * Math.sin(p.azimuth * radians);
    const north = h * Math.cos(p.azimuth * radians);
    const up = distance * Math.sin(p.altitude * radians);
    const radial = up * Math.cos(lat) - north * Math.sin(lat);
    const px = x + radial * Math.cos(lng) - east * Math.sin(lng);
    const py = y + radial * Math.sin(lng) + east * Math.cos(lng);
    const pz = z + up * Math.sin(lat) + north * Math.cos(lat);
    return {
      lat: Math.atan2(pz, Math.hypot(px, py)) / radians,
      lng: Math.atan2(py, px) / radians,
      altitude: Math.hypot(px, py, pz) - earthRadius
    };
  };
}

export async function globeView(host: MapHost): Promise<MapView> {
  const [{ Map3DElement, MapMode, MarkerElement, Polyline3DElement, AltitudeMode }, { ElevationService }] =
    await Promise.all([importLibrary('maps3d'), importLibrary('elevation')]);
  host.signal.throwIfAborted();
  if (!MarkerElement || !Polyline3DElement) throw new Error('Repères 3D indisponibles');
  const terrain = new ElevationService();
  async function viewpoint(place: Location) {
    const point = coordinates(place);
    const { results } = await terrain.getElevationForLocations({ locations: [point] });
    if (!results.length) throw new Error('Altitude du terrain inconnue');
    return { ...point, altitude: Math.max(0, results[0].elevation) + 60 };
  }

  let frame = host.initial;
  let home = await viewpoint(frame.place);
  host.signal.throwIfAborted();
  const { signal } = host;
  const target = bodies.find(body => frame.layers[body] && frame.sky[body].altitude >= 0 &&
    frame.sky[body].altitude < 36) ?? (frame.sky.sun.altitude >= 0 ? 'sun' : 'moon');
  const map = new Map3DElement({
    mode: MapMode.HYBRID, cameraPosition: home, range: 1000, tilt: 88, fov: 80,
    heading: frame.sky[target].azimuth,
    defaultUIHidden: true
  });
  if (!('cameraPosition' in map)) throw new Error('Caméra 3D indisponible');
  map.style.cssText = 'display:block;width:100%;height:100%';
  const observer = new MarkerElement({ position: coordinates(frame.place), title: 'Observateur' });
  map.append(observer);
  const absolute = AltitudeMode.ABSOLUTE;
  const createDisc = (body: Star) => {
    const marker = new MarkerElement({
      altitudeMode: absolute, anchorLeft: '-50%', anchorTop: '-50%',
      title: body === 'sun' ? 'Soleil' : 'Lune'
    });
    const disc = document.createElement('canvas');
    disc.width = disc.height = 160;
    disc.style.cssText = 'display:block;width:80px;height:80px;pointer-events:none';
    marker.append(disc);
    map.append(marker);
    return { marker, disc, ctx: disc.getContext('2d')! };
  };
  const discs = { sun: createDisc('sun'), moon: createDisc('moon') };
  const lines: google.maps.maps3d.Polyline3DElement[] = [];
  const horizon: google.maps.maps3d.MarkerElement[] = [];
  let request = 0;
  let pathsDirty = true;
  let pending = false;
  let initialized = false;

  function render() {
    request = 0;
    const camera = map.cameraPosition;
    if (signal.aborted || !camera || pending) return;
    const project = cameraProjection(frame.place, camera);
    let lineIndex = 0;
    let labelIndex = 0;
    for (const body of bodies) {
      const { marker, disc, ctx } = discs[body];
      const p = frame.sky[body];
      const show = frame.layers[body] && p.altitude >= 0;
      marker.position = show ? project(p) : null;
      if (show) {
        // Angular semidiameter, with a readable minimum for wide-angle views.
        const angle = body === 'moon' ? Math.asin(1737.4 / frame.sky.distance) : .2666 * radians;
        const diameter = map.clientHeight * Math.tan(angle) / Math.tan((map.fov ?? 80) * radians / 2);
        const size = Math.round(2 * Math.max(26, diameter)) + 'px';
        if (disc.style.width !== size) disc.style.width = disc.style.height = size;
        ctx.clearRect(0, 0, 160, 160);
        drawDisc(ctx, body, frame.sky, { x: 80, y: 80 }, 40);
      }
      if (!pathsDirty || !frame.layers[body === 'sun' ? 'sunPath' : 'moonPath']) continue;
      for (const arc of frame.day[body].arcs) {
        const line = lines[lineIndex++] ?? new Polyline3DElement({ altitudeMode: absolute, strokeWidth: 2 });
        if (!line.parentNode) { lines.push(line); map.append(line); }
        line.strokeColor = colors[body];
        line.path = arc.map(project);
      }
      for (const event of frame.day[body].events) {
        const label = horizon[labelIndex++] ?? new MarkerElement({ altitudeMode: absolute });
        if (!label.parentNode) { horizon.push(label); map.append(label); }
        label.style.cssText = `color:${colors[body]};background:#090e23dc;padding:3px 7px;border-radius:8px;font:12px sans-serif`;
        label.textContent = (event.rising ? '↗ ' : '↘ ') + Math.round(event.azimuth) + '°';
        label.position = project({ ...event, altitude: 0 });
      }
    }
    if (pathsDirty) {
      lines.splice(lineIndex).forEach(line => line.remove());
      horizon.splice(labelIndex).forEach(label => label.remove());
      pathsDirty = false;
    }
  }

  function schedule(paths = false) {
    pathsDirty ||= paths;
    if (!request && !signal.aborted) request = requestAnimationFrame(render);
  }
  function center() {
    map.cameraPosition = home;
    map.range = 1000;
    map.tilt = 88;
    map.fov = 80;
    map.roll = 0;
    schedule(true);
  }
  function relocate(place: Location) {
    pending = true;
    observer.position = coordinates(place);
    discs.sun.marker.position = discs.moon.marker.position = null;
    lines.splice(0).forEach(line => line.remove());
    horizon.splice(0).forEach(label => label.remove());
    void viewpoint(place).then(position => {
      if (signal.aborted || frame.place !== place) return;
      home = position;
      pending = false;
      center();
    }).catch(() => { if (frame.place === place) host.failure(); });
  }

  map.addEventListener('gmp-click', e => {
    if (e.position) host.select(e.position.lat, e.position.lng);
  }, { signal });
  map.addEventListener('gmp-error', host.failure, { signal });
  map.addEventListener('gmp-camerapositionchange', () => schedule(true), { signal });
  map.addEventListener('gmp-fovchange', () => schedule(), { signal });
  map.addEventListener('gmp-headingchange', () => host.heading(map.heading ?? 0), { signal });
  map.addEventListener('gmp-steadychange', e => {
    if (e.isSteady && !initialized) {
      initialized = true;
      host.ready();
      schedule(true);
    }
  }, { signal });
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(request);
    map.replaceChildren();
    map.remove();
  }, { once: true });
  host.surface.append(map);
  host.heading(map.heading ?? 0);
  schedule(true);
  return {
    center,
    update(next) {
      const previous = frame;
      frame = next;
      if (next.place !== previous.place) relocate(next.place);
      schedule(previous.day !== next.day || previous.layers !== next.layers);
    },
    zoom: delta => {
      const fov = map.fov ?? 80;
      const range = map.range ?? 1000;
      // At maximum field of view, dolly backwards using the native camera.
      if (fov >= 80 && (delta < 0 || range > 1000)) {
        map.range = delta < 0 ? range * 1.5 : Math.max(1000, range / 1.5);
      } else {
        map.fov = Math.max(5, Math.min(80, fov * 1.3 ** -delta));
      }
    },
    rotate: degrees => {
      const camera = map.cameraPosition;
      map.heading = degrees;
      if (camera) map.cameraPosition = camera;
    },
    tilt: delta => {
      const camera = map.cameraPosition;
      map.tilt = Math.max(0, Math.min(90, (map.tilt ?? 88) + delta));
      if (camera) map.cameraPosition = camera;
    },
    aim: azimuth => { center(); map.heading = azimuth; map.tilt = 90; map.fov = 80; },
    resize: () => schedule(true)
  };
}

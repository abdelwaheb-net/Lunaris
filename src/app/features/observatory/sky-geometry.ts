import {
  ArcType, CallbackProperty, Cartesian3, Color, ColorMaterialProperty, ConstantPositionProperty,
  ConstantProperty, JulianDate, LabelStyle,
  Math as GeoMath, Matrix3, Matrix4, Simon1994PlanetaryPositions, Transforms, Viewer
} from 'cesium';
import { bodies, Direction, SkyFrame, Star, visibleArcs } from '../live-map/live-ephemeris';
import { colors } from '../live-map/sky-overlay';

export type CameraMode = 'globe' | 'air' | 'ground';
export const layerLabels = {
  atmosphere: 'Atmosphère', stars: 'Étoiles', lighting: 'Éclairage terrestre', shadows: 'Ombres du relief',
  terrain: 'Relief 3D', info: 'Informations', terminator: 'Limite jour / nuit',
  subpoints: 'Points subsolaire et sublunaire', geography: 'Grille géographique',
  cardinals: 'Points cardinaux', azimuth: 'Grille azimutale', equator: 'Équateur céleste', ecliptic: 'Écliptique'
};
export type SceneLayers = Record<keyof typeof layerLabels, boolean>;
const names = { sun: 'Soleil', moon: 'Lune' };
const degrees = GeoMath.toDegrees;
const radians = GeoMath.toRadians;
const ring = Array.from({ length: 181 }, (_, i) => i * 2);

// Use the same ephemeris and ICRF fallback as Cesium's native Sun/Moon.
// Subpoints use the geocentric vector. Tracking subtracts the eye position first.
export function celestialFrame(time: JulianDate) {
  const rotation = Transforms.computeIcrfToFixedMatrix(time) ?? Transforms.computeTemeToPseudoFixedMatrix(time);
  const fixed = (p: Cartesian3) => Matrix3.multiplyByVector(rotation, p, new Cartesian3());
  return {
    sun: fixed(Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(time)),
    moon: fixed(Simon1994PlanetaryPositions.computeMoonPositionInEarthInertialFrame(time)),
    fixed
  };
}
type CelestialFrame = ReturnType<typeof celestialFrame>;

export function topocentric(origin: Cartesian3, target: Cartesian3): Direction {
  const inverse = Matrix4.inverseTransformation(Transforms.eastNorthUpToFixedFrame(origin), new Matrix4());
  const { x: east, y: north, z: up } = Matrix4.multiplyByPoint(inverse, target, new Cartesian3());
  return {
    azimuth: (degrees(Math.atan2(east, north)) + 360) % 360,
    altitude: degrees(Math.atan2(up, Math.hypot(east, north)))
  };
}

// SunCalc starts at south, positive west, in radians (converted by AstronomyService).
// SkyFrame already uses degrees clockwise from north. In ENU, east = sin(A), north = cos(A).
function localPoint(transform: Matrix4, p: Direction, distance: number) {
  const horizontal = distance * Math.cos(radians(p.altitude));
  const local = new Cartesian3(horizontal * Math.sin(radians(p.azimuth)),
    horizontal * Math.cos(radians(p.azimuth)), distance * Math.sin(radians(p.altitude)));
  return Matrix4.multiplyByPoint(transform, local, new Cartesian3());
}

function surface(vector: Cartesian3, height: number) {
  return Cartesian3.fromRadians(Math.atan2(vector.y, vector.x), Math.atan2(vector.z, Math.hypot(vector.x, vector.y)), height);
}

export class SkyGeometry {
  private readonly lines = new Map<string, { positions: Cartesian3[]; color: ConstantProperty }>();
  private readonly markers = new Map<string, { position: ConstantPositionProperty; text: ConstantProperty }>();
  private last = Number.NaN;
  private pathDay?: SkyFrame['day'];
  private readonly paths: Record<Star, Direction[][]> = { sun: [], moon: [] };

  constructor(private readonly viewer: Viewer) {}

  private line(positions: Cartesian3[], color: string, width = 1, alpha = .65) {
    if (positions.length < 2) return;
    this.viewer.entities.add({
      polyline: { positions, arcType: ArcType.NONE, width, material: Color.fromCssColorString(color).withAlpha(alpha) }
    });
  }

  private label(position: Cartesian3, text: string, color: string) {
    this.viewer.entities.add({ position, label: this.caption(text, Color.fromCssColorString(color)) });
  }

  private caption(text: string | ConstantProperty, fillColor: Color) {
    return {
      text, font: 'bold 13px sans-serif', fillColor,
      style: LabelStyle.FILL_AND_OUTLINE, outlineColor: Color.BLACK, outlineWidth: 3
    };
  }

  // Retain the same primitives during fast playback. A non-constant positions
  // property keeps Cesium from rebuilding a static polyline mesh on every tick.
  private movingLine(key: string, positions: Cartesian3[], css: string, width: number, alpha: number) {
    const color = Color.fromCssColorString(css).withAlpha(alpha);
    const current = this.lines.get(key);
    if (current) {
      current.positions = positions;
      current.color.setValue(color);
      return;
    }
    const line = { positions, color: new ConstantProperty(color) };
    this.lines.set(key, line);
    this.viewer.entities.add({
      polyline: {
        positions: new CallbackProperty(() => line.positions, false),
        arcType: ArcType.NONE, width, material: new ColorMaterialProperty(line.color)
      }
    });
  }

  private movingMarker(key: string, point: Cartesian3, css: string, label?: string) {
    const current = this.markers.get(key);
    if (current) {
      current.position.setValue(point);
      if (label) current.text.setValue(label);
      return;
    }
    const position = new ConstantPositionProperty(point);
    const text = new ConstantProperty(label);
    const color = Color.fromCssColorString(css);
    this.markers.set(key, { position, text });
    this.viewer.entities.add({
      position,
      point: label ? undefined : { pixelSize: 10, color },
      label: label ? this.caption(text, color) : undefined
    });
  }

  rebuild(frame: SkyFrame, origin: Cartesian3, mode: CameraMode, layers: SceneLayers) {
    // This layer owns the viewer's default entity collection.
    this.viewer.entities.removeAll();
    this.lines.clear();
    this.markers.clear();
    this.last = Number.NaN;
    const transform = Transforms.eastNorthUpToFixedFrame(origin);
    const radius = mode === 'air' ? 4800 : 20_000;
    const at = (azimuth: number, altitude: number) => localPoint(transform, { azimuth, altitude }, radius);
    if (mode !== 'ground') {
      this.viewer.entities.add({
        position: origin, point: { color: Color.GOLD, outlineColor: Color.WHITE, outlineWidth: 2, pixelSize: 9 }
      });
      if (layers.geography) {
        for (let lng = -180; lng < 180; lng += 30) {
          this.line(ring.map(i => Cartesian3.fromDegrees(lng, i / 2 - 90, 6500)), '#adcaf8', 1, .32);
        }
        for (let lat = -75; lat <= 75; lat += 15) {
          this.line(ring.map(i => Cartesian3.fromDegrees(i, lat, 6500)), '#adcaf8', 1, .32);
        }
      }
    }
    if (mode === 'globe') return;
    if (layers.cardinals) {
      ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((name, index) =>
        this.label(at(index * 45, 2), name, index ? '#ecf4ff' : '#ff997b'));
    }
    if (layers.azimuth) {
      for (let a = 0; a < 360; a += 30) {
        this.line(Array.from({ length: 31 }, (_, i) => at(a, 3 * i)), '#b9d1ff', 1, .4);
      }
      for (let alt = 0; alt < 90; alt += 15) {
        this.line(ring.map(a => at(a, alt)), '#b9d1ff', 1, .4);
        if (alt) this.label(at(0, alt), alt + '°', '#b9d1ff');
      }
    }
    // Apparent altitudes in the panels include refraction. Cesium renders a
    // geometric sky, so trace its own unrefracted vectors on the celestial dome.
    if (frame.day !== this.pathDay) {
      this.pathDay = frame.day;
      const samples: Record<Star, Direction[]> = { sun: [], moon: [] };
      for (let t = frame.day.start; ; t = Math.min(frame.day.end, t + 600_000)) {
        const sky = celestialFrame(JulianDate.fromDate(new Date(t)));
        for (const body of bodies) samples[body].push(topocentric(origin, sky[body]));
        if (t === frame.day.end) break;
      }
      for (const body of bodies) this.paths[body] = visibleArcs(samples[body]);
    }
    for (const body of bodies) {
      if (!frame.layers[body === 'sun' ? 'sunPath' : 'moonPath']) continue;
      for (const arc of this.paths[body]) {
        this.line(arc.map(p => at(p.azimuth, p.altitude)), colors[body], 2, .9);
      }
      for (const event of frame.day[body].events) {
        const text = (event.rising ? '↗ ' : '↘ ') + names[body] + ' ' + Math.round(event.azimuth) + '°';
        this.label(at(event.azimuth, .5), text, colors[body]);
      }
    }
  }

  update(frame: SkyFrame, origin: Cartesian3, mode: CameraMode, layers: SceneLayers, sky: CelestialFrame) {
    // The terminator moves about 0.125° per 30 s. Do not rebuild it at display frame rate.
    if (Math.abs(frame.time - this.last) < (mode === 'air' ? 5000 : 30_000)) return;
    this.last = frame.time;
    if (mode === 'ground') {
      if (layers.equator) this.skyCircle(sky, origin, 0, '#91d6ff');
      if (layers.ecliptic) this.skyCircle(sky, origin, 23.43928, '#ffce76');
      return;
    }
    if (mode === 'air') {
      const transform = Transforms.eastNorthUpToFixedFrame(origin);
      for (const body of bodies) {
        if (!frame.layers[body]) continue;
        const direction = frame.sky[body];
        const end = localPoint(transform, { azimuth: direction.azimuth, altitude: 0 }, 4200);
        const visible = direction.altitude >= 0;
        this.movingLine(body, [origin, end], colors[body], 3, visible ? .95 : .35);
        this.movingMarker(body, end, colors[body], names[body] + (visible ? '' : ' ↓ sous l’horizon'));
      }
    }
    if (layers.subpoints) {
      for (const body of bodies) {
        this.movingMarker('point-' + body, surface(sky[body], 11_000), colors[body]);
        this.movingMarker('name-' + body, surface(sky[body], 170_000), colors[body],
          body === 'sun' ? 'Point subsolaire' : 'Point sublunaire');
      }
    }
    if (layers.terminator) {
      const normal = Cartesian3.normalize(sky.sun, new Cartesian3());
      const east = Cartesian3.cross(Cartesian3.UNIT_Z, normal, new Cartesian3());
      Cartesian3.normalize(east, east);
      const north = Cartesian3.cross(normal, east, new Cartesian3());
      this.movingLine('terminator', ring.map(a => surface(Cartesian3.add(
        Cartesian3.multiplyByScalar(east, Math.cos(radians(a)), new Cartesian3()),
        Cartesian3.multiplyByScalar(north, Math.sin(radians(a)), new Cartesian3()), new Cartesian3()
      ), 11_000)), '#ffdc9f', 1.5, .75);
    }
  }

  private skyCircle(sky: CelestialFrame, origin: Cartesian3, tilt: number, color: string) {
    const transform = Transforms.eastNorthUpToFixedFrame(origin);
    const zenith = Matrix4.multiplyByPointAsVector(transform, Cartesian3.UNIT_Z, new Cartesian3());
    const x = sky.fixed(Cartesian3.UNIT_X);
    const y = sky.fixed(new Cartesian3(0, Math.cos(radians(tilt)), Math.sin(radians(tilt))));
    // The visible half of the great circle is centred on the projected zenith.
    const a = Cartesian3.dot(x, zenith);
    const b = Cartesian3.dot(y, zenith);
    const centre = Math.atan2(b, a);
    const span = Math.hypot(a, b) < 1e-12 ? 2 * Math.PI : Math.PI;
    const arc = ring.map(deg => {
      const angle = centre + (deg / 360 - .5) * span;
      const point = Cartesian3.multiplyByScalar(x, 20_000 * Math.cos(angle), new Cartesian3());
      Cartesian3.add(point, Cartesian3.multiplyByScalar(y, 20_000 * Math.sin(angle), new Cartesian3()), point);
      return Cartesian3.add(origin, point, point);
    });
    this.movingLine('circle-' + tilt, arc, color, 1, .65);
  }
}

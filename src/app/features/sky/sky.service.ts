import { Injectable, inject, signal } from '@angular/core';
import { AstroTime, Body, EquatorFromVector, Horizon, RotateVector, Rotation_EQJ_EQD, Spherical, VectorFromSphere } from 'astronomy-engine';
import { EphemerisService } from '../../core/luminaries.service';
import { PlanetaryCalculationsService, planets } from '../../core/planetary-calculations.service';
import { Remote, getJson, record } from '../../core/remote';

type Pair = [number,number];
interface Catalog {
  stars: { id: number; name: string; mag: number; xy: Pair }[];
  figures: { id: string; lines: Pair[][] }[];
}
export interface SkyPoint {
  name: string;
  azimuth: number;
  altitude: number;
  color: string;
  radius: number;
  label: boolean;
}
interface XRCapability { isSessionSupported(mode: 'immersive-ar'): Promise<boolean> }

@Injectable()
export class SkyService {
  private readonly core = inject(EphemerisService);
  private readonly system = inject(PlanetaryCalculationsService);
  readonly catalog = new Remote<Catalog>();
  readonly xr = signal('Compatibilité WebXR inconnue');
  readonly status = signal('');
  readonly bearing = signal(0);
  readonly listening = signal(false);
  private session?: AbortController;
  private timer?: number;

  constructor() {
    this.load();
    const xr = (navigator as Navigator & { xr?: XRCapability }).xr;
    if (xr) void xr.isSessionSupported('immersive-ar').then(ok =>
      this.xr.set(ok ? 'WebXR disponible · session AR non intégrée' : 'WebXR AR indisponible')).catch(() => this.xr.set('WebXR inaccessible'));
    else this.xr.set('WebXR indisponible');
  }
  load() {
    void this.catalog.load(async signal => {
      const data = await getJson(new URL('catalog/sky.json',document.baseURI).href,signal);
      if (!record(data) || !Array.isArray(data['stars']) || !Array.isArray(data['figures'])) throw new Error();
      return { stars: data['stars'], figures: data['figures'] };
    });
  }
  project(time: number) {
    const date = new AstroTime(new Date(time));
    const rotation = Rotation_EQJ_EQD(date);
    const site = this.core.site();
    const local = ([lon,lat]: Pair) => {
      const eq = EquatorFromVector(RotateVector(rotation,VectorFromSphere(new Spherical(lat,lon,1),date)));
      const { altitude, azimuth } = Horizon(date,site,eq.ra,eq.dec,'normal');
      return { altitude, azimuth };
    };
    const catalog = this.catalog.data();
    const points: SkyPoint[] = [...planets, { id: Body.Moon, name: 'Lune', color: '#cddaff' },
      { id: Body.Sun, name: 'Soleil', color: '#ffcd69' }].map(body => ({
        ...this.system.coordinates(body.id,time), name: body.name, color: body.color,
        radius: body.id === Body.Moon || body.id === Body.Sun ? 7 : 4, label: true
      }));
    for (const star of catalog?.stars ?? []) points.push({
      ...local(star.xy), name: star.name || 'HIP ' + star.id, radius: Math.max(.6,2.5-star.mag*.42),
      color: '#e6efff', label: star.mag < 1 && !!star.name
    });
    const figures = (catalog?.figures ?? []).map(f => ({ name: f.id, lines: f.lines.map(line => line.map(local)) }));
    return { points,figures };
  }
  async orient() {
    if (this.listening()) { this.stop(); return; }
    if (!window.isSecureContext || !window.DeviceOrientationEvent) { this.status.set('Capteur ou contexte sécurisé indisponible.'); return; }
    const session = this.session = new AbortController();
    this.status.set('En attente d’un cap absolu…');
    this.listening.set(true);
    try {
      const api = DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?: (absolute: boolean) => Promise<string>};
      if (api.requestPermission && await api.requestPermission(true) !== 'granted') throw new Error();
      if (session.signal.aborted) return;
      const read = (e: DeviceOrientationEvent) => {
        const compass = (e as DeviceOrientationEvent & {webkitCompassHeading?: number}).webkitCompassHeading;
        const heading = compass ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : null);
        if (heading === null || !Number.isFinite(heading)) return;
        clearTimeout(this.timer);
        this.bearing.set(Math.round(heading + (screen.orientation?.angle ?? 0) + 360) % 360);
        this.status.set('Cap du téléphone · tenir à plat, précision selon étalonnage.');
      };
      window.addEventListener('deviceorientation',read,{signal:session.signal});
      window.addEventListener('deviceorientationabsolute',read as EventListener,{signal:session.signal});
      this.timer = window.setTimeout(() => this.stop('Aucun cap absolu reçu. Orientation manuelle.'),8000);
    } catch { if (!session.signal.aborted) this.stop('Accès aux capteurs refusé ou indisponible.'); }
  }
  stop(message = '') {
    this.session?.abort();
    window.clearTimeout(this.timer);
    this.listening.set(false);
    this.status.set(message);
  }
  ngOnDestroy() { this.stop(); }
}

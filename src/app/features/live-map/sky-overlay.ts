import { bodies, Direction, SkyFrame, Star } from './live-ephemeris';

export interface Point { x: number; y: number }
export interface Projection {
  worldSize: number;
  palette?: 'light' | 'dark' | 'satellite';
  project(lat: number, lng: number): Point | null;
}
export const colors = { sun: '#ffca67', moon: '#abcbff' };
const palettes = {
  dark: {
    ...colors, rim: '#0a1029a6', label: '#090e23de', cardinal: '#fffaf2',
    horizon: '#f9f5e9a8', grid: '#dae2ff50', tick: '#f9f5e9b0', observer: '#5786ff'
  },
  light: {
    sun: '#ac4104', moon: '#1846ae', rim: '#fffffff0', label: '#fffffff5', cardinal: '#15294b',
    horizon: '#193458bb', grid: '#25466b87', tick: '#193458d9', observer: '#1254cf'
  },
  satellite: {
    sun: '#ffdc68', moon: '#95e4ff', rim: '#050f21ed', label: '#07152af5', cardinal: '#ffffff',
    horizon: '#ffffffe0', grid: '#e3f2ff9c', tick: '#ffffffed', observer: '#1485ff'
  }
};
const rad = Math.PI / 180;
const tau = 2 * Math.PI;

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
}

function moonSurface(ctx: CanvasRenderingContext2D, fraction: number, limb: number) {
  const light = ctx.createRadialGradient(-.28, -.25, .1, 0, 0, 1);
  light.addColorStop(0, '#ffffef');
  light.addColorStop(.82, '#d3dded');
  light.addColorStop(1, '#92a1bc');
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  // Fixed maria and impact craters stay in place as the terminator moves.
  for (const [x, y, r] of [[-.42, -.38, .32], [-.67, -.04, .2], [.05, -.42, .18],
    [.31, -.22, .24], [.53, .07, .17], [.69, -.35, .12], [-.32, .19, .14]]) {
    circle(ctx, x, y, r);
    ctx.fillStyle = 'rgba(44,57,80,.27)';
    ctx.fill();
  }
  for (let i = 1; i <= 72; i++) {
    const r = .015 + (i % 7) * .008;
    circle(ctx, Math.sin(i * 47) * .91, Math.cos(i * 37) * .95, r);
    ctx.fillStyle = i % 3 ? '#34456930' : '#ffffff88';
    ctx.fill();
  }
  ctx.rotate(limb - Math.PI / 2);
  ctx.beginPath();
  ctx.arc(0, 0, 1, Math.PI / 2, 1.5 * Math.PI);
  const k = 1 - 2 * fraction;
  ctx.ellipse(0, 0, Math.max(.00001, Math.abs(k)), 1, 0, -Math.PI / 2, Math.PI / 2, k < 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(8,15,39,.87)';
  ctx.fill();
}

export function drawDisc(ctx: CanvasRenderingContext2D, body: Star, sky: SkyFrame['sky'], at: Point,
  size: number, outline = colors[body]) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(size, size);
  const halo = ctx.createRadialGradient(0, 0, .9, 0, 0, 2);
  halo.addColorStop(0, colors[body] + (body === 'sun' ? 'b8' : '56'));
  halo.addColorStop(1, colors[body] + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(-2, -2, 4, 4);
  circle(ctx, 0, 0, 1);
  ctx.strokeStyle = outline;
  ctx.lineWidth = outline === colors[body] ? .075 : .18;
  ctx.stroke();
  ctx.clip();
  if (body === 'moon') {
    moonSurface(ctx, sky.illumination, sky.limb);
  } else {
    const light = ctx.createRadialGradient(-.17, -.16, .02, 0, 0, 1);
    light.addColorStop(0, '#fffef2');
    light.addColorStop(.55, '#ffeb9f');
    light.addColorStop(.88, '#ffb334');
    light.addColorStop(1, '#ff7d21');
    ctx.fillStyle = light;
    ctx.fillRect(-1, -1, 2, 2);
  }
  ctx.restore();
}

// Express the local azimuthal chart in Mercator world pixels. Project every point
// with the active map camera, including during pan, zoom, rotation and pitch.
export function drawChart(canvas: HTMLCanvasElement, camera: Projection, frame: SkyFrame) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) return;
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const { place, day, sky, layers } = frame;
  const ink = palettes[camera.palette ?? 'dark'];
  const latitude = Math.max(-85.05112878, Math.min(85.05112878, place.latitude));
  const origin = camera.project(latitude, place.longitude);
  if (!origin || !Number.isFinite(origin.x + origin.y)) return;
  const radius = Math.max(48, Math.min(width * (width < 840 ? .30 : .21), height * .27, 322));
  const mercator = Math.asinh(Math.tan(latitude * rad));
  function point(azimuth: number, distance: number): Point {
    const d = tau * distance / camera.worldSize;
    const lat = Math.atan(Math.sinh(mercator + d * Math.cos(azimuth * rad))) / rad;
    return camera.project(lat, place.longitude + d * Math.sin(azimuth * rad) / rad) ?? origin!;
  }
  const position = (p: Direction) => point(p.azimuth, radius * (1 - Math.max(0, p.altitude) / 90));
  const line = (points: Point[], color: string, weight: number, dash: number[] = []) => {
    ctx.beginPath();
    let previous: Point | undefined;
    for (const p of points) {
      if (!previous || Math.abs(p.x - previous.x) > camera.worldSize / 2) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      previous = p;
    }
    ctx.setLineDash(dash);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const label = (p: Point, value: string, color: string) => {
    ctx.font = 'bold 11px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink.label;
    const half = ctx.measureText(value).width / 2 + 5;
    ctx.beginPath();
    ctx.roundRect(p.x - half, p.y - 9, half * 2, 18, 5);
    ctx.fill();
    if (camera.palette === 'light') {
      ctx.strokeStyle = '#1d385845';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fillText(value, p.x, p.y);
  };
  ctx.lineCap = 'round';
  for (const ratio of [1, 2 / 3, 1 / 3]) {
    const ring = Array.from({ length: 121 }, (_, i) => point(i * 3, radius * ratio));
    if (ratio === 1 && camera.palette !== undefined) line(ring, ink.rim, 2.75);
    line(ring, ratio === 1 ? ink.horizon : ink.grid, 1, ratio === 1 ? [] : [2, 5]);
  }
  for (let az = 0; az < 360; az += 10) {
    line([point(az, radius - (az % 30 ? 4 : 8)), point(az, radius)], ink.tick, 1);
  }
  ['N', 'E', 'S', 'O'].forEach((name, i) => label(point(i * 90, radius + 15), name, ink.cardinal));

  for (const body of bodies) {
    if (!layers[body === 'sun' ? 'sunPath' : 'moonPath']) continue;
    const color = ink[body];
    for (const arc of day[body].arcs) {
      const points = arc.map(position);
      line(points, ink.rim, 4);
      line(points, color, 1.8, body === 'moon' ? [5, 5] : []);
    }
    for (const event of day[body].events) {
      const p = point(event.azimuth, radius);
      if (camera.palette) line([origin, p], ink.rim, 3, [4, 6]);
      line([origin, p], color + (camera.palette ? 'df' : 'a8'), 1, [4, 6]);
      label(point(event.azimuth, radius + (body === 'sun' ? -12 : 12)),
        (event.rising ? '↗ ' : '↘ ') + Math.round(event.azimuth) + '°', color);
    }
  }
  for (const body of bodies) {
    if (!layers[body]) continue;
    const p = position(sky[body]);
    const up = sky[body].altitude >= 0;
    line([origin, p], camera.palette ? ink.rim : '#060b21aa', 4, up ? [] : [3, 6]);
    line([origin, p], ink[body], 2, up ? [] : [3, 6]);
  }
  circle(ctx, origin.x, origin.y, 7);
  ctx.fillStyle = ink.observer;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'white';
  ctx.stroke();
  for (const body of bodies) {
    if (!layers[body]) continue;
    const up = sky[body].altitude >= 0;
    ctx.globalAlpha = up ? 1 : .58;
    const at = position(sky[body]);
    const size = width < 600 ? 12 : 16;
    if (camera.palette) {
      circle(ctx, at.x, at.y, size + 1);
      ctx.lineWidth = 3;
      ctx.strokeStyle = ink.rim;
      ctx.stroke();
    }
    drawDisc(ctx, body, sky, at, size, ink[body]);
    ctx.globalAlpha = 1;
  }
}

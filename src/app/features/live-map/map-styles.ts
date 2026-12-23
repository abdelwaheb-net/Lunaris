import type { Map as LibreMap, RasterSourceSpecification, StyleSpecification } from 'maplibre-gl';
import voyager from './styles/voyager.json';
import positron from './styles/positron.json';
import darkMatter from './styles/dark-matter.json';

export const mapStyles = [
  { id: 'positron', title: 'Clair', detail: 'CARTO Positron' },
  { id: 'osm', title: 'Standard', detail: 'OpenStreetMap' },
  { id: 'voyager', title: 'Coloré', detail: 'CARTO Voyager' },
  { id: 'dark-matter', title: 'Sombre', detail: 'CARTO Dark Matter' },
  { id: 'satellite', title: 'Satellite', detail: 'Mapterhorn Imagery' },
  { id: 'terrain', title: 'Terrain', detail: 'Relief ombré' }
] as const;

export type LibreStyle = typeof mapStyles[number]['id'];
export type StyleChoice = LibreStyle | 'auto';
const storageKey = 'lunaris.live-map.maplibre.style';

export function readStyle(): StyleChoice {
  try {
    const value = localStorage.getItem(storageKey);
    if (value === 'auto') return value;
    return mapStyles.find(item => item.id === value)?.id ?? 'voyager';
  } catch {
    return 'voyager';
  }
}

export function rememberStyle(choice: StyleChoice) {
  try {
    localStorage.setItem(storageKey, choice);
  } catch {
    // Storage can be unavailable in a private or embedded browsing context.
  }
}

export function resolveStyle(choice: StyleChoice, sunAltitude: number): LibreStyle {
  return choice === 'auto' ? (sunAltitude >= 0 ? 'voyager' : 'dark-matter') : choice;
}

const mapterhorn = '<a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener">Mapterhorn · Sources</a>';
const osm = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';

export function basemap(style: LibreStyle): StyleSpecification | string {
  if (style !== 'osm' && style !== 'satellite') {
    // Locally adapted CARTO designs. Only OpenFreeMap supplies tiles and glyphs.
    const design = style === 'positron' ? positron : style === 'dark-matter' ? darkMatter : voyager;
    return structuredClone(design) as unknown as StyleSpecification;
  }

  const satellite = style === 'satellite';
  const source: RasterSourceSpecification = satellite ? {
    type: 'raster', tiles: ['https://tiles.mapterhorn.com/imagery/{z}/{x}/{y}.webp'],
    tileSize: 512, maxzoom: 13, attribution: mapterhorn
  } : {
    type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    tileSize: 256, maxzoom: 19, attribution: osm
  };
  return {
    version: 8,
    sources: { [style]: source },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': satellite ? '#213745' : '#f2f0eb' } },
      { id: 'tiles', type: 'raster', source: style }
    ]
  };
}

// Hillshade stays below streets and text. It leaves the projection used by
// the observer's azimuthal diagram unchanged, even with a tilted camera.
export function addRelief(map: LibreMap) {
  map.addSource('relief', {
    type: 'raster-dem', encoding: 'terrarium', tileSize: 512, maxzoom: 12,
    tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'], attribution: mapterhorn
  });
  const before = map.getStyle().layers.find(layer => layer.type === 'line' || layer.type === 'symbol');
  map.addLayer({
    id: 'relief-shade', type: 'hillshade', source: 'relief',
    paint: {
      'hillshade-exaggeration': .55, 'hillshade-illumination-anchor': 'map',
      'hillshade-shadow-color': '#364c56', 'hillshade-highlight-color': '#fffbed',
      'hillshade-accent-color': '#627963'
    }
  }, before?.id);
}

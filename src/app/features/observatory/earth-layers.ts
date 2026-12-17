import {
  Credit, CustomHeightmapTerrainProvider, GeographicTilingScheme, ImageryProvider,
  OpenStreetMapImageryProvider, UrlTemplateImageryProvider, WebMapServiceImageryProvider,
  WebMapTileServiceImageryProvider, WebMercatorTilingScheme
} from 'cesium';

export const backgrounds = [
  { key: 'earth', name: 'Terre · Blue Marble' },
  { key: 'osm', name: 'OpenStreetMap' },
  { key: 'satellite', name: 'Satellite · MODIS' },
  { key: 'night', name: 'Nuit · VIIRS 2012' },
  { key: 'local', name: 'Globe · Natural Earth' }
] as const;
export type Background = typeof backgrounds[number]['key'];

const nasa = new Credit('<a href="https://www.earthdata.nasa.gov/">NASA EOSDIS / GIBS</a>', true);

// Natural Earth II ships with Cesium. It also covers missing polar or network tiles.
export function localEarth() {
  const root = new URL('cesium/Assets/Textures/NaturalEarthII/', document.baseURI);
  return new UrlTemplateImageryProvider({
    url: root.href + '{z}/{x}/{reverseY}.jpg',
    maximumLevel: 2, tilingScheme: new GeographicTilingScheme(),
    credit: new Credit('Natural Earth II', true)
  });
}

export function imagery(type: Exclude<Background, 'local'>, snapshot: string): ImageryProvider {
  if (type === 'osm') {
    return new OpenStreetMapImageryProvider({
      url: 'https://tile.openstreetmap.org/', maximumLevel: 18,
      credit: new Credit('© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', true)
    });
  }
  if (type === 'satellite') {
    const layer = 'MODIS_Terra_CorrectedReflectance_TrueColor';
    return new WebMapTileServiceImageryProvider({
      url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/${snapshot}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.jpg`,
      tileMatrixSetID: 'GoogleMapsCompatible_Level9', layer, style: 'default',
      format: 'image/jpeg', maximumLevel: 9, credit: nasa
    });
  }
  return new WebMapServiceImageryProvider({
    url: 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi',
    layers: type === 'night' ? 'VIIRS_CityLights_2012' : 'BlueMarble_ShadedRelief_Bathymetry',
    parameters: { version: '1.1.1', format: 'image/jpeg' },
    enablePickFeatures: false, maximumLevel: 8, credit: nasa
  });
}

const terrainCredit = new Credit(
  '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Relief · AWS Terrain Tiles / sources</a>', true
);
const gridSize = 65;
const maxLevel = 14;

// Terrarium uses Web Mercator and stores elevation in RGB, not grayscale.
// Request a parent tile for close views instead of fetching nonexistent levels.
export class PublicTerrain {
  private readonly cache = new Map<string, Promise<Float32Array>>();
  private readonly abort = new AbortController();
  private inFlight = 0;
  readonly provider = new CustomHeightmapTerrainProvider({
    width: gridSize, height: gridSize,
    tilingScheme: new WebMercatorTilingScheme(),
    credit: terrainCredit,
    // Undefined is Cesium's signal to defer a tile request to a later frame.
    callback: (x, y, level) => this.inFlight < 6 ? this.sample(x, y, level) : undefined
  });

  constructor(private readonly onFailure: () => void) {}

  destroy() {
    this.abort.abort();
    this.cache.clear();
  }

  private async tile(path: string) {
    const response = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${path}.png`,
      { signal: this.abort.signal });
    if (!response.ok) throw new Error('Relief indisponible');
    const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (!ctx || image.width !== 256 || image.height !== 256) throw new Error('Tuile de relief invalide');
      ctx.drawImage(image, 0, 0);
      const rgba = ctx.getImageData(0, 0, 256, 256).data;
      const data = new Float32Array(256 * 256);
      for (let i = 0; i < data.length; i++) {
        const p = 4 * i;
        data[i] = Math.max(0, rgba[p] * 256 + rgba[p + 1] + rgba[p + 2] / 256 - 32768);
      }
      return data;
    } finally {
      image.close();
    }
  }

  private async sample(x: number, y: number, level: number) {
    const z = Math.min(maxLevel, level);
    const factor = 2 ** (level - z);
    const key = `${z}/${Math.floor(x / factor)}/${Math.floor(y / factor)}`;
    let tile = this.cache.get(key);
    if (!tile) {
      if (this.cache.size >= 64) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
      this.inFlight++;
      tile = this.tile(key).finally(() => { this.inFlight--; });
      this.cache.set(key, tile);
    }
    const heights = new Float32Array(gridSize * gridSize);
    try {
      const pixels = await tile;
      const offset = (n: number, i: number) => (n % factor + i / (gridSize - 1)) * 255 / factor;
      for (let j = 0; j < gridSize; j++) {
        const v = offset(y, j);
        const row = Math.floor(v);
        for (let i = 0; i < gridSize; i++) {
          const u = offset(x, i);
          const col = Math.floor(u);
          const across = (r: number) => {
            const a = pixels[256 * r + col];
            return a + (pixels[256 * r + Math.min(255, col + 1)] - a) * (u - col);
          };
          const top = across(row);
          heights[j * gridSize + i] = top + (across(Math.min(255, row + 1)) - top) * (v - row);
        }
      }
    } catch {
      if (!this.abort.signal.aborted) this.onFailure();
    }
    return heights;
  }
}

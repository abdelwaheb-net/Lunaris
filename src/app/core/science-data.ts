import { config } from './config';
import { getJson } from './remote';

export const sources = {
  sun: {name:'UAI · Rayon solaire nominal',url:'https://www.iau.org/static/resolutions/IAU2015_English.pdf'},
  engine: {name:'Astronomy Engine',url:'https://github.com/cosinekitty/astronomy/tree/master/source/js'},
  planets: {name:'JPL · Planètes',url:'https://ssd.jpl.nasa.gov/planets/phys_par.html'},
  moons: {name:'JPL · Satellites',url:'https://ssd.jpl.nasa.gov/sats/phys_par/'},
  eclipse: {name:'NASA · Éclipses',url:'https://science.nasa.gov/moon/eclipses/'},
  moon: {name:'NASA · Phases',url:'https://science.nasa.gov/moon/moon-phases/'},
  weather: {name:'Open-Meteo',url:'https://open-meteo.com/en/docs'},
  aurora: {name:'NOAA · OVATION',url:'https://www.swpc.noaa.gov/products/aurora-30-minute-forecast'},
  exoplanets: {name:'NASA Exoplanet Archive',url:'https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html'},
  launches: {name:'Launch Library 2',url:'https://ll.thespacedevs.com/docs/'},
  news: {name:'Spaceflight News API',url:'https://api.spaceflightnewsapi.net/v4/docs/'}
};
export type SourceId = keyof typeof sources;
export interface Citation { name:string; url:string }
export type Feed = 'launches'|'news'|'exoplanets'|'aurora';
export interface ScientificRecord<T> {
  value:T;
  source:string;
  instant:number;
  kind:'forecast'|'calculation'|'reading';
  unit:string;
  precision:string;
}

export function timestamp(value:unknown):number|null {
  if(typeof value!=='string' || !value.trim())return null;
  const time=Date.parse(value);
  return Number.isFinite(time)?time:null;
}

export function publicFeed(feed:Feed,signal:AbortSignal) {
  if(config.gateway) {
    const url=new URL(config.gateway.replace(/\/$/,'')+'/'+feed,document.baseURI);
    if(url.origin!==location.origin) throw new Error('Origine invalide');
    return getJson(url.href,signal);
  }
  if(feed==='aurora') return getJson(config.noaa+'/json/ovation_aurora_latest.json',signal);
  if(feed==='exoplanets') {
    const query='select pl_name,hostname,pl_bmasse,pl_bmasselim,pl_bmassprov,pl_rade,pl_radelim,sy_dist,pl_orbper,pl_orbsmax,discoverymethod,disc_year from pscomppars';
    return getJson(config.exoplanets+'?'+new URLSearchParams({query,format:'json'}),signal);
  }
  return getJson(config[feed],signal);
}

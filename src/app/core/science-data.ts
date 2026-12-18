import { config } from './config';
import { getJson } from './remote';

export const sources = {
  kp: {name:'NOAA · Kp',url:'https://www.swpc.noaa.gov/products/planetary-k-index'},
  simbad: {name:'SIMBAD · CDS Strasbourg',url:'https://simbad.cds.unistra.fr/simbad/'},
  cad: {name:'JPL · Close Approaches',url:'https://ssd-api.jpl.nasa.gov/doc/cad.html'},
  sentry: {name:'JPL · Sentry',url:'https://cneos.jpl.nasa.gov/sentry/'},
  transfer: {name:'NASA · Mechanics of Space Flight',url:'https://science.nasa.gov/learn/basics-of-space-flight/chapter4-1/'},
  history: {name:'NASA · Histoire cosmique',url:'https://science.nasa.gov/universe/overview/'},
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
export type Feed = 'launches'|'news'|'exoplanets'|'aurora'|'discoveries';
export interface ScientificRecord<T> {
  value:T;
  source:string;
  instant:number;
  kind:'forecast'|'calculation'|'reading'|'simulation'|'historical'|'hypothesis'|'estimate';
  unit:string;
  precision:string;
  observed?:number;
  retrieved?:number;
  uncertainty?:string;
  method?:string;
  status?:'available'|'partial'|'unavailable'|'archived';
}

export interface ScientificResult<T> extends ScientificRecord<T> {
  method:string;
  uncertainty:string;
  status:NonNullable<ScientificRecord<T>['status']>;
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
  if(feed==='discoveries'){
    const query='select top 6 pl_name,hostname,discoverymethod,disc_year,disc_pubdate from pscomppars where disc_pubdate is not null order by disc_pubdate desc,pl_name';
    return getJson(config.exoplanets+'?'+new URLSearchParams({query,format:'json'}),signal);
  }
  if(feed==='exoplanets') {
    const query='select pl_name,hostname,pl_bmasse,pl_bmasselim,pl_bmassprov,pl_rade,pl_radelim,sy_dist,pl_orbper,pl_orbsmax,discoverymethod,disc_year,st_teff,st_lum,pl_insol,pl_eqt,pl_insolerr1,pl_insolerr2,pl_radeerr1,pl_radeerr2,pl_bmasseerr1,pl_bmasseerr2,pl_orbpererr1,pl_orbpererr2,pl_insollim,st_tefflim,st_lumlim,pl_orbsmaxlim,disc_pubdate from pscomppars';
    return getJson(config.exoplanets+'?'+new URLSearchParams({query,format:'json'}),signal);
  }
  return getJson(config[feed],signal);
}

import { Injectable, signal } from '@angular/core';
import { config } from './config';

export const registry=[
  ['sky','Astronomy Engine','Éphémérides','Calcul local','/ciel','https://github.com/cosinekitty/astronomy'],
  ['elements','CelesTrak · GP','Éléments orbitaux','Catalogue / saisie','/satellites','https://celestrak.org/NORAD/documentation/gp-data-formats.php'],
  ['groups','CelesTrak · groupes','Constellations','Catalogue','/satellites','https://celestrak.org/NORAD/elements/'],
  ['kp','NOAA · Kp','Géomagnétisme','Indice','/meteo','https://www.swpc.noaa.gov/products/planetary-k-index'],
  ['wind','NOAA · RTSW','Vent solaire','Mesure','/meteo','https://www.swpc.noaa.gov/products/real-time-solar-wind'],
  ['mag','NOAA · RTSW','Champ interplanétaire','Mesure','/meteo','https://www.swpc.noaa.gov/products/real-time-solar-wind'],
  ['alerts','NOAA · SWPC','Bulletins officiels','Avis publiés','/meteo','https://www.swpc.noaa.gov/'],
  ['flares','NOAA · GOES','Éruptions','Mesure','/meteo','https://www.swpc.noaa.gov/products/goes-x-ray-flux'],
  ['cme','NASA · DONKI','Éjections coronales','Catalogue','/meteo','https://ccmc.gsfc.nasa.gov/DONKI/'],
  ['aurora','NOAA · OVATION','Aurores','Prévision','/jumeau','https://www.swpc.noaa.gov/products/aurora-30-minute-forecast'],
  ['cad','JPL · CAD','Approches','Calcul publié','/defense','https://ssd-api.jpl.nasa.gov/doc/cad.html'],
  ['sentry','JPL · Sentry','Solutions virtuelles','Modèle publié','/defense','https://ssd-api.jpl.nasa.gov/doc/sentry.html'],
  ['neo','ESA · NEOCC / NASA','Petits corps','Extrait daté','/defense','https://neo.ssa.esa.int/computer-access'],
  ['weather','Open-Meteo','Conditions au site','Prévision','/reseau','https://open-meteo.com/en/docs'],
  ['planets','NASA · PSCompPars','Exoplanètes','Catalogue','/exoplanetes','https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html'],
  ['missions','Lunaris','Campagnes','Journal privé','/pilotage',''],
  ['projects','Lunaris','Travaux du projet actif','Index privé','/projets','']
] as const;
export type Channel=typeof registry[number][0];
export type Outcome='loading'|'ready'|'empty'|'error'|'idle';
export const labels={loading:'En cours',ready:'Chargé',empty:'Aucun résultat',error:'Indisponible',idle:'Non chargé'};
export const gatewayRequired=(key:Channel)=>!config.gateway&&(key==='cad'||key==='sentry');
interface Entry{channel:Channel;time:number;state:Outcome;elapsed:number}
@Injectable({providedIn:'root'})
export class SyncLedger {
  readonly latest=signal<Partial<Record<Channel,Entry>>>({});
  readonly history=signal<Entry[]>([]);
  readonly labels=labels;
  write(channel:Channel,state:Outcome,start=Date.now()){
    const time=Date.now(),entry={channel,time,state,elapsed:time-start};
    this.latest.update(old=>({...old,[channel]:entry}));
    if(state!=='idle'&&state!=='loading')this.history.update(list=>[entry,...list].slice(0,100));
  }
}

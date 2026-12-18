import { Injectable } from '@angular/core';
import { ScientificResult, sources } from '../../core/science-data';
import type { Exoplanet } from './exoplanets.service';

const model={name:'Kopparapu et al. 2014 · tableau 1',url:'https://arxiv.org/abs/1404.5292'};
export const atmosphere=new Map([
  ['TRAPPIST-1 b',{label:'Webb · le rayonnement diurne mesuré défavorise une atmosphère épaisse.',url:'https://science.nasa.gov/universe/exoplanets/webb-measures-the-temperature-of-a-trappist-1-exoplanet/'}],
  ['TRAPPIST-1 c',{label:'Webb · une épaisse atmosphère riche en CO₂ est défavorisée.',url:'https://science.nasa.gov/missions/webb/webb-rules-out-thick-carbon-dioxide-atmosphere-for-rocky-exoplanet/'}],
  ['HD 209458 b',{label:'Hubble · signature du sodium observée en transmission.',url:'https://science.nasa.gov/missions/hubble/hubble-makes-first-direct-measurements-of-atmosphere-on-world-around-another-star/'}]
]);

@Injectable({providedIn:'root'})
export class HabitabilityAnalysisEngine{
  private limits(teff:number|null){
    if(teff===null||teff<2600||teff>7200)return null;
    const t=teff-5780;
    return {
      inner:1.107+t*(1.332e-4+t*(1.58e-8+t*(-8.308e-12-t*1.931e-15))),
      outer:.356+t*(6.171e-5+t*(1.698e-9+t*(-3.198e-12-t*5.575e-16)))
    };
  }
  equilibrium(flux:number,albedo:number){return 278.3*(flux*(1-albedo))**.25;}
  estimate(p:Exoplanet,albedo:number){
    const fromCatalog=p.flux!==null&&p.flux>0;
    const flux=fromCatalog?p.flux:p.axis&&!p.axisLimited&&p.axis>0&&p.logLuminosity!==null?10**p.logLuminosity/p.axis**2:null;
    const limits=this.limits(p.teff);
    const zone=!limits?'Zone indéterminée · température stellaire absente ou hors domaine':
      !flux?'Zone indéterminée · flux absent':flux>limits.inner?'Côté chaud':flux<limits.outer?'Côté froid':'Dans la zone conservatrice du modèle';
    const temperature=flux?this.equilibrium(flux,albedo):null;
    const [minus,plus]=p.errors.flux;
    const bounds=fromCatalog&&flux&&minus!==null&&plus!==null&&flux+minus>0?
      [this.equilibrium(flux+minus,albedo),this.equilibrium(flux+plus,albedo)]:null;
    const trace:ScientificResult<number|null>={
      source:sources.exoplanets.name,kind:'estimate',instant:Date.now(),value:temperature,unit:'K',precision:'arrondi à 1 K',
      method:(fromCatalog?'Flux PSCompPars':'Flux dérivé de L★ / a²')+' · bilan radiatif uniforme, corps noir',
      status:flux?'available':'unavailable',uncertainty:bounds?'Intervalle lié au flux seul · '+bounds.map(Math.round).join(' à ')+' K':'Intervalle de température indisponible'
    };
    return {model,trace,temperature,zone,flux,limits,atmosphere:atmosphere.get(p.name)};
  }
}

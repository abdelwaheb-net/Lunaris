import { Exoplanet } from '../exoplanets/exoplanets.service';
import { draft } from './lab';
import { lookup, problem } from './registry';

export function planetRecipe(planet:Exoplanet,loaded:boolean){
    const model=lookup('world')!,s=draft(model),keys:string[]=[];
    const use=(key:string,v:number|null)=>{
      const f=model.fields.find(a=>a.key===key)!;
      if(v!==null&&v>=f.min&&v<=f.max){s.params[key]=v;keys.push(f.label);}
    };
    if(planet.massLimit===0)use('mass',planet.mass);
    if(planet.radiusLimit===0)use('radius',planet.radius);
    if(!planet.axisLimited)use('axis',planet.axis);
    if(planet.logLuminosity!==null)use('light',10**planet.logLuminosity);
    const [ml,mh]=planet.errors.mass,[rl,rh]=planet.errors.radius;
    if(planet.massLimit===0&&planet.radiusLimit===0&&planet.mass===s.params['mass']&&planet.radius===s.params['radius']&&
      ml!==null&&ml<=0&&mh!==null&&mh>=0&&rl!==null&&rl<=0&&rh!==null&&rh>=0){
      const withErrors={...s.params,mminus:-ml,mplus:mh,rminus:-rl,rplus:rh};
      if(!problem(model,withErrors)){
        s.params=withErrors;keys.push('écarts de masse et de rayon');
      }
    }
    s.name=planet.name.slice(0,90);
    s.source='Initialisation NASA PSCompPars · '+(loaded?'flux chargé':'extrait local')+' · '+planet.name+' · '+(keys.join(', ')||'aucun champ exploitable')+
      ' · provenance masse '+planet.massKind+'. Autres champs et ajustements manuels hypothétiques.';
    return s;
}

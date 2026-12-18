import { Injectable, computed, inject } from '@angular/core';
import { EquatorFromVector, Horizon, RotateVector, Rotation_EQJ_EQD, Spherical, VectorFromSphere } from 'astronomy-engine';
import { StellarCatalog } from '../../core/stellar-catalog';
import { normalize } from '../../core/body-facts';
import { EphemerisService } from '../../core/luminaries.service';
import { objects, SkyObject } from './objects';

export const compact=(s:string)=>normalize(s).replace(/\s/g,'');
export function surveyImage(obj:SkyObject,fov:number){
  const query=new URLSearchParams({hips:'CDS/P/DSS2/color',ra:String(obj.ra),dec:String(obj.dec),width:'640',height:'640',
    projection:'TAN',coordsys:'icrs',format:'jpg',fov:String(fov)});
  return 'https://alasky.cds.unistra.fr/hips-image-services/hips2fits?'+query;
}

@Injectable({providedIn:'root'})
export class DeepSpaceCatalog {
  private readonly core=inject(EphemerisService);
  readonly stars=inject(StellarCatalog);
  readonly objects=computed<SkyObject[]>(()=>{
    const source={name:'D3-Celestial · Olaf Frohn',url:'https://github.com/ofrohn/d3-celestial/tree/master/data'};
    const stars=(this.stars.feed.data()?.stars??[]).filter(s=>s.name!=='Sirius').map(s=>({
      name:'HIP '+s.id,alias:(s.name?s.name+' · ':'')+'mag. '+s.mag,type:'Étoile',ra:s.xy[0]<0?s.xy[0]+360:s.xy[0],dec:s.xy[1],source
    }));
    return [...objects,...stars];
  });
  readonly types=[...new Set(objects.map(o=>o.type))].sort();
  search(q:string,type:string){
    return this.objects().filter(o=>(!type||o.type===type)&&compact(o.name+' '+o.alias+' '+o.type).includes(compact(q)));
  }
  recognize(text:string){
    const key=normalize(text);
    const matches=(name:string)=>{
      const term=normalize(name).replace(/[+*]/g,c=>'\\'+c).replaceAll(' ','\\s*');
      return new RegExp('(?:^|[^a-z0-9])'+term+'(?![a-z0-9])').test(key);
    };
    const base=objects.find(o=>matches(o.name)||o.alias.split(' · ').some(matches));
    if(base)return base;
    const hip=key.match(/\bhip\s*(\d+)\b/)?.[1];
    return this.objects().find(o=>o.name==='HIP '+hip||o.name.startsWith('HIP ')&&o.alias.includes(' · ')&&
      key.split(/[^a-z0-9]+/).includes(normalize(o.alias.split(' · ')[0])));
  }
  coordinates(o:SkyObject){return 'J2000 · AD '+o.ra.toFixed(4)+'° · Déc '+o.dec.toFixed(4)+'°';}
  altitude(o:SkyObject){
    const when=new Date(this.core.time.minute());
    const direction=VectorFromSphere(new Spherical(o.dec,o.ra,1),when);
    const eq=EquatorFromVector(RotateVector(Rotation_EQJ_EQD(when),direction));
    return Horizon(when,this.core.site(),eq.ra,eq.dec).altitude;
  }
  separation(a:SkyObject,b:SkyObject){
    const k=Math.PI/180;
    const cos=Math.sin(a.dec*k)*Math.sin(b.dec*k)+Math.cos(a.dec*k)*Math.cos(b.dec*k)*Math.cos((a.ra-b.ra)*k);
    return Math.acos(Math.min(1,Math.max(-1,cos)))/k;
  }
  simbad(o:SkyObject){return 'https://simbad.cds.unistra.fr/simbad/sim-id?Ident='+encodeURIComponent(o.name);}
  gaia(o:SkyObject){
    const query='SELECT TOP 50 source_id,ra,dec,phot_g_mean_mag FROM gaiadr3.gaia_source WHERE 1=CONTAINS(POINT(\'ICRS\',ra,dec),CIRCLE(\'ICRS\','+o.ra+','+o.dec+',0.05)) ORDER BY phot_g_mean_mag';
    return 'https://gea.esac.esa.int/tap-server/tap/sync?'+new URLSearchParams({REQUEST:'doQuery',LANG:'ADQL',FORMAT:'csv',QUERY:query});
  }
}

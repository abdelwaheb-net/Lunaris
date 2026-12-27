import { Injectable, computed, inject, signal } from '@angular/core';
import lookup from '@photostructure/tz-lookup';
import { LocationService, validPlace, City } from '../../core/location.service';
import { LunarisText } from '../../core/lunaris-text';
import { Location } from '../../models/astronomy.models';
import { normalize } from '../../core/body-facts';
import { getJson, Remote } from '../../core/remote';

// The bundled Natural Earth files use 2D GeoJSON positions, longitude first.
export type AtlasPosition = [longitude: number, latitude: number];
type PolygonCoordinates = AtlasPosition[][];
type CountryGeometry =
  | {type:'Polygon'; coordinates:PolygonCoordinates}
  | {type:'MultiPolygon'; coordinates:PolygonCoordinates[]};
interface AtlasFeature<Geometry, Properties> {
  type:'Feature';
  geometry:Geometry;
  properties:Properties;
  bbox?:[west:number, south:number, east:number, north:number];
}
interface AtlasCollection<Item> {
  type:'FeatureCollection';
  features:Item[];
}
interface CountryInfo {code:string; continent:string; name:string}
export type Country = AtlasFeature<CountryGeometry, CountryInfo>;
type Town = AtlasFeature<{type:'Point'; coordinates:AtlasPosition},
  {code:string; name:string; ascii:string|null; alt:string|null}>;
type CountryOption = CountryInfo & {label:string};
export const continents:Record<string,string>={'Africa':'002','Asia':'142','Europe':'150','North America':'003','South America':'005','Oceania':'009','Antarctica':'AQ'};
export function polygons(item:Country):PolygonCoordinates[]{
  return item.geometry.type==='Polygon'?[item.geometry.coordinates]:item.geometry.coordinates;
}
function inside(x:number,y:number,ring:AtlasPosition[]){
  let match=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)match=!match;
  }
  return match;
}

@Injectable({providedIn:'root'})
export class AtlasService {
  readonly ui=inject(LunarisText);
  readonly places=inject(LocationService);
  readonly countries=new Remote<AtlasCollection<Country>>();
  readonly cities=new Remote<AtlasCollection<Town>>();
  readonly features=computed<Country[]>(()=>this.countries.data()?.features??[]);
  readonly names=computed(()=>new Intl.DisplayNames(this.ui.locale(),{type:'region'}));
  readonly list=computed<CountryOption[]>(()=>this.features().map(item=>({...item.properties,label:this.name(item.properties.code)}))
    .sort((a,b)=>a.label.localeCompare(b.label,this.ui.locale())));
  readonly continent=signal('');
  readonly country=signal('');
  readonly choices=computed<CountryOption[]>(()=>this.list().filter(c=>!this.continent()||c.continent===this.continent()));
  readonly selection=computed(()=>this.features().filter(({properties:p})=>this.country()?p.code===this.country():
    this.continent()?p.continent===this.continent():true));
  readonly selectedCode=signal('');
  constructor(){
    void this.countries.load(async s=>await getJson('atlas/natural-earth.geojson',s) as AtlasCollection<Country>);
    void this.cities.load(async s=>await getJson('atlas/cities.geojson',s) as AtlasCollection<Town>);
  }
  name(code:string){
    const key=continents[code]??code;
    if(/^[A-Z]{2}$|^\d{3}$/.test(key))return this.names().of(key)??code;
    return this.features().find(f=>f.properties.code===code)?.properties.name??code;
  }
  codeAt(lat:number,lon:number){
    return this.features().find(f=>{
      const b=f.bbox;
      if(b&&(lon<b[0]||lat<b[1]||lon>b[2]||lat>b[3]))return false;
      return polygons(f).some(poly=>inside(lon,lat,poly[0])&&!poly.slice(1).some(hole=>inside(lon,lat,hole)));
    })?.properties.code??'';
  }
  select(place:Location){
    if(!validPlace(place))return false;
    this.selectedCode.set(this.codeAt(place.latitude,place.longitude));
    this.places.selected.set(place);
    return true;
  }
  point(lat:number,lon:number,elevation?:number){
    try{
      const code=this.codeAt(lat,lon);
      return this.select({latitude:lat,longitude:lon,elevation,timezone:lookup(lat,lon),
        city:lat.toFixed(4)+'°, '+lon.toFixed(4)+'°',country:code?this.name(code):'—'});
    }catch{return false;}
  }
  local(query:string):City[]{
    const q=normalize(query);
    const filtered=this.choices(),allowed=new Set(filtered.map(item=>item.code));
    const towns:Town[]=this.cities.data()?.features??[];
    return towns.filter(({properties:p})=>(!this.country()&&!this.continent()||allowed.has(p.code))&&
      normalize([p.name,p.ascii,p.alt].join(' ')).includes(q)).slice(0,10).map(t=>{
        const [longitude,latitude]=t.geometry.coordinates,city=t.properties.name,country=this.name(t.properties.code);
        return {latitude,longitude,city,country,timezone:lookup(latitude,longitude),label:city+' · '+country};
      });
  }
}

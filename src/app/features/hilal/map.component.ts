import { HorizonProfileViewComponent } from './horizon/horizon-profile-view.component';
import { Terrain3dViewComponent } from './horizon/terrain-3d-view.component';
import { HilalHorizonService } from './horizon/hilal-horizon.service';
import { HorizonMapLayerComponent } from './horizon/horizon-map-layer.component';
import { HorizonSummaryComponent } from './horizon/horizon-summary.component';
import { TerrainSourceComponent } from './horizon/terrain-source.component';
import { Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { EarthMapComponent, MapPoint, Pair } from '../../shared/earth-map.component';
import { JournalService } from '../community/journal.service';
import { CrescentObservationService } from './crescent-observation.service';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { Model, Rating, references } from './visibility-models';
import { palette, raster, ratings, VisibilityGridService } from './visibility-grid.service';
import { AtlasService } from './atlas.service';
import { SiteControlsComponent } from './site-controls.component';
import { HilalWeatherComponent } from './weather.component';
import { GlobalCityComparisonService } from './intelligence/global-city-comparison.service';
import { HilalVision } from './studio/hilal-vision';
import { regions } from './regions';

@Component({
  selector:'app-crescent-map',imports:[HorizonProfileViewComponent,Terrain3dViewComponent,HorizonSummaryComponent,HorizonMapLayerComponent,TerrainSourceComponent,RouterLink,EarthMapComponent,SiteControlsComponent,HilalWeatherComponent],
  providers:[VisibilityGridService,JournalService,CrescentObservationService],
  templateUrl:'./map.component.html',styleUrl:'./map.component.css'
})
export class CrescentMapComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly t=this.ui.t;
  readonly atlas=inject(AtlasService);
  readonly obs=inject(CrescentObservationService);
  readonly zones=inject(VisibilityGridService);
  readonly map=signal<L.Map|null>(null);
  readonly error=signal(false);
  readonly opened=signal(true);
  private readonly router=inject(Router);
  private readonly popupAt=signal<Pair|null>(null);
  readonly reports=signal(false);
  readonly intelligence=input(false);
  readonly cities=inject(GlobalCityComparisonService);
  private readonly vision=inject(HilalVision);
  readonly studioView=computed(()=>this.vision.mode()?'vision':'ground');
  readonly horizon=inject(HilalHorizonService);
  readonly relief=signal(false);
  readonly terrain3d=signal(false);
  private previousStudio=false;
  toggleRelief(){
    this.relief.update(v=>!v);
    if(this.relief()){
      this.previousStudio=this.autoStudio();
      this.autoStudio.set(false);this.opened.set(true);
      this.horizon.terrainVisible.set(true);
      const p=this.h.site();this.map()?.setView([p.latitude,p.longitude],10);
    }else{
      this.terrain3d.set(false);
      this.autoStudio.set(this.previousStudio);
    }
  }
  readonly autoStudio=linkedSignal(()=>!this.intelligence());
  readonly showCities=linkedSignal(()=>this.intelligence());
  readonly compare=linkedSignal<Model|null>(()=>{this.h.model();return null;});
  changeComparison(id:string){this.compare.set(this.h.models.find(m=>m===id&&m!==this.h.model())??null);}
  readonly filter=signal<Rating|null>(null);
  readonly palette=palette;
  readonly ratings=ratings;
  readonly references=references;
  readonly center:Pair=history.state?.['studio']
    ? [this.h.site().latitude,this.h.site().longitude] : [15,0];
  readonly selectedCode=computed(()=>{
    const p=this.h.site();
    return this.atlas.codeAt(p.latitude,p.longitude);
  });
  readonly country=computed(()=>this.selectedCode()?this.atlas.name(this.selectedCode()):this.h.site().country);
  readonly sightings=computed(()=>this.obs.reports().filter(row=>row.localTime.slice(0,10)===this.h.date()&&row.hilal.coordinates));
  readonly points=computed<MapPoint[]>(()=>{
    const p=this.h.site();
    const list:MapPoint[]=[{coordinates:[p.latitude,p.longitude],name:p.city,color:'#152245',radius:8}];
    if(this.showCities())for(const row of this.cities.entries()){
      const city=row.site,model=this.h.model(),rating=row.evening.results[model].rating;
      const comparison=this.compare();
      const description=(m:Model)=>m+' · '+this.cities.engine.comparison.result(row.evening,m);
      list.push({coordinates:[city.latitude,city.longitude],name:city.city+' · '+description(model)+(comparison?' / '+description(comparison):''),
        color:palette[ratings.indexOf(rating)],radius:6});
    }
    if(this.reports())for(const row of this.sightings()){
      list.push({coordinates:row.hilal.coordinates!,name:[row.city,this.obs.outcome(row.hilal.seen),this.obs.status(row.hilal.status)].join(' · '),
        color:row.hilal.seen?'#0c5eef':'#412311',radius:6});
    }
    return list;
  });
  readonly ranked=computed(()=>{
    const model=this.h.model();
    return regions.map(site=>({site,rating:this.cities.engine.analyze(site,this.h.date()).evening.results[model].rating}))
      .sort((a,b)=>ratings.indexOf(a.rating)-ratings.indexOf(b.rating));
  });
  readonly metrics=computed(()=>{
    const e=this.h.forecast(),s=e.dusk,t=this.h.time,u=this.ui,l=this.l;
    return [[u.sunset,t.format(e.sunset,'stamp')],[u.moonset,t.format(e.moonset,'stamp')],
      [l('Setting interval'),u.number(e.lag,1,' min')],[l('Altitude'),u.angle(s?.altitude,2)],
      [l('Azimuth'),u.angle(s?.azimuth,2)],[l('Elongation'),u.angle(s?.elongation,2)],
      [l('Age'),u.number(e.age,2,' h')],[l('Width'),u.number(s?.width,3,'′')]];
  });
  private picked=false;
  utc(time:number){return new Date(time).toISOString().replace('T',' ').slice(0,16);}
  constructor(){
    effect(clean=>{
      const coords=this.popupAt(),p=this.h.site(),map=this.map();
      if(!coords||!map||!this.opened()||coords[0]!==p.latitude||coords[1]!==p.longitude)return;
      const body=document.createElement('div');
      body.dir=this.ui.rtl()?'rtl':'ltr';
      const heading=document.createElement('strong'),summary=document.createElement('p'),action=document.createElement('button');
      heading.textContent=p.city+' · '+this.ui.date(this.h.date());
      summary.textContent=this.h.model()+' · '+this.h.rating(this.h.result().rating)+' · '+
        this.ui.sunset+' '+this.h.time.format(this.h.forecast().sunset);
      summary.style.cssText='color:#21375b;margin:6px 0 10px';
      action.textContent=this.l('Simulate here');
      action.style.cssText='color:white;background:#234580;padding:6px 12px;border-radius:8px;cursor:pointer';
      action.onclick=()=>{this.h.prepareSimulation();void this.router.navigateByUrl('/hilal/simulateur');};
      const studio=document.createElement('button');
      studio.textContent='Hilal Studio ↗';
      studio.style.cssText=action.style.cssText+';margin-inline-start:4px';
      studio.onclick=()=>{void this.router.navigate(['/hilal/studio'],{fragment:this.studioView()});};
      body.append(heading,summary,action,studio);
      const popup=L.popup({maxWidth:250,offset:[0,-8]}).setLatLng(coords).setContent(body).openOn(map);
      const close=()=>this.popupAt.set(null);
      popup.on('remove',close);
      clean(()=>{popup.off('remove',close);popup.remove();});
    });
    effect(clean=>{
      const map=this.map(),features=this.atlas.features();
      if(!map||!features.length)return;
      const borders=L.geoJSON(features,{interactive:false,style:{weight:.8,color:'#405676',fillOpacity:.08,fillColor:'#adc6ea'}}).addTo(map);
      clean(()=>{borders.remove();});
    });
    effect(clean=>{
      const map=this.map(),grid=this.zones.grid();
      if(!map||!grid)return;
      const mask=this.atlas.country()||this.atlas.continent()?this.atlas.selection():null;
      const url=raster(grid,this.h.model(),this.filter(),mask,this.compare());
      const layer=L.imageOverlay(url,[[-85.05112878,-180],[85.05112878,180]],{
        opacity:.63,interactive:false,className:'hilal-grid',zIndex:0
      }).addTo(map);
      clean(()=>{layer.remove();});
    });
    effect(()=>{
      const map=this.map(),selection=this.atlas.selection();
      if(!map)return;
      if(this.atlas.continent()||this.atlas.country()){
        if(!selection.length)return;
        const bounds=L.geoJSON(selection).getBounds();
        if(bounds.isValid())map.fitBounds(bounds,{padding:[10,10],maxZoom:8,animate:false});
      }
    });
    effect(()=>{
      const place=this.h.site(),map=this.map();
      this.opened.set(true);
      if(map&&!this.picked){
        const pos=L.latLng(place.latitude,place.longitude);
        if(!map.getBounds().contains(pos))map.panTo(pos,{animate:false});
      }
      this.picked=false;
    });
  }
  pick([lat,lon]:Pair){
    const current=this.h.site();
    const same=lat===current.latitude&&lon===current.longitude;
    this.picked=!same;
    const match=this.showCities()?this.cities.selection().find(c=>c.latitude===lat&&c.longitude===lon):undefined;
    const ok=same||(match?this.atlas.select(match):this.atlas.point(lat,lon));
    this.error.set(!ok);this.opened.set(true);
    if(ok&&this.autoStudio()){
      void this.router.navigate(['/hilal/studio'],{fragment:this.studioView()});
      return;
    }
    this.popupAt.set(ok?[lat,lon]:null);
  }
  world(){
    this.popupAt.set(null);
    this.atlas.country.set('');this.atlas.continent.set('');this.filter.set(null);
    this.map()?.fitBounds([[-76,-180],[76,180]],{animate:false});
  }
  zoomSite(){
    const p=this.h.site();this.map()?.setView([p.latitude,p.longitude],7);
  }
  reference(site:typeof regions[number]){
    this.world();
    this.atlas.select({...site,city:site.names[this.ui.index()],country:this.atlas.name(site.country)});
    this.map()?.setView([site.latitude,site.longitude],4);
  }
}

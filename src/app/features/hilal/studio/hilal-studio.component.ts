import { HilalCameraService } from '../camera/hilal-camera.service';
import { HorizonSummaryComponent } from '../horizon/horizon-summary.component';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Body, Observer } from 'astronomy-engine';
import { direction } from '../../../core/ephemeris';
import { ExpertiseSelectorComponent } from '../../../shared/expertise-selector.component';
import { AtlasService } from '../atlas.service';
import { ComparisonComponent } from '../comparison.component';
import { HilalSimulation } from '../hilal-simulation';
import { PhaseDiscComponent } from '../lunar-view.component';
import { SiteControlsComponent } from '../site-controls.component';
import { HilalWeatherComponent } from '../weather.component';
import { AstronomicalTimelineComponent } from './astronomical-timeline.component';
import { EarthMoonSunComponent } from './earth-moon-sun.component';
import { GroundViewComponent } from './ground-view.component';
import { HilalVision, defaults, wrap } from './hilal-vision';
import { LocationComparisonComponent, SiteVisit } from './location-comparison.component';

type View='space'|'ground'|'vision';
type Panel='science'|'site'|'optics'|'air';
@Component({
  imports:[HorizonSummaryComponent,RouterLink,ExpertiseSelectorComponent,EarthMoonSunComponent,GroundViewComponent,PhaseDiscComponent,
    SiteControlsComponent,AstronomicalTimelineComponent,LocationComparisonComponent,ComparisonComponent,HilalWeatherComponent],
  templateUrl:'./hilal-studio.component.html',styleUrl:'./hilal-studio.component.css'
})
export class HilalStudioComponent extends HilalSimulation {
  readonly v=inject(HilalVision);
  readonly camera=inject(HilalCameraService);
  readonly atlas=inject(AtlasService);
  readonly t=this.ui.t;
  readonly views=[['space','Space view'],['ground','Ground view'],['vision','Hilal Vision']] as const;
  readonly panels=[['science','Ephemerides'],['site','Observing site'],['optics','Appearance'],['air','Atmosphere']] as const;
  readonly view=signal<View>('space');
  readonly panel=signal<Panel>('science');
  readonly compare=signal<'places'|'models'>('places');
  readonly utc=computed(()=>new Date(this.instant()).toISOString().slice(0,19).replace('T',' '));
  readonly displayControls=[
    {name:'Brightness',value:this.v.brightness,min:20,max:200,step:1,unit:'%'},
    {name:'Contrast',value:this.v.contrast,min:50,max:180,step:1,unit:'%'},
    {name:'Exposure',value:this.v.exposure,min:-3,max:3,step:.1,unit:' EV'}
  ];
  readonly horns=computed(()=>{
    const tilt=this.frame()?.tilt;
    return tilt==null?'—':[wrap(tilt-90),wrap(tilt+90)].map(v=>this.ui.angle(v,2)).join(' / ');
  });
  readonly settings=computed(()=>{
    const e=this.h.forecast(),p=this.h.site();
    const o=new Observer(p.latitude,p.longitude,p.elevation??0);
    const at=(body:Body,t:number|null)=>{
      if(t===null)return null;
      try{return direction(body,t,o);}catch{return null;}
    };
    return [
      {name:this.ui.sunset,at:e.sunset,sun:at(Body.Sun,e.sunset),moon:e.dusk},
      {name:this.ui.moonset,at:e.moonset,sun:at(Body.Sun,e.moonset),moon:at(Body.Moon,e.moonset)}
    ];
  });
  constructor(){
    super();
    const fragment=inject(ActivatedRoute).snapshot.fragment;
    if(fragment==='ground'||fragment==='vision')this.show(fragment);
  }
  show(view:View){
    this.view.set(view);
    if(view==='vision'){
      if(!this.v.mode())this.v.mode.set(1);
      this.panel.set('optics');
    }else{
      if(view==='ground')this.v.mode.set(0);
      this.panel.set('science');
    }
  }
  instrument(mode:number){
    this.v.mode.set(mode);
    this.view.set(mode?'vision':'ground');
    if(this.panel()!=='air')this.panel.set(mode?'optics':'science');
  }
  tab(panel:Panel){
    if((panel==='air'||panel==='optics')&&this.view()==='space')this.show('ground');
    this.panel.set(panel);
  }
  visit(visit:SiteVisit,el:HTMLElement){
    this.pause();
    if(!this.atlas.select(visit.site))return;
    this.h.setDate(visit.date);
    if(visit.instant!==null)this.seek(visit.instant);
    this.show('ground');
    el.scrollIntoView({block:'start'});
  }
  resetAir(){this.v.air.set(defaults());}
  openMap(){
    this.pause();
    const time=this.instant();
    this.h.setDate(this.date());
    this.instant.set(time);
    this.atlas.continent.set('');this.atlas.country.set('');
  }
}

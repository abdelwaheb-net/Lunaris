import { Injectable, computed, inject, linkedSignal, signal } from '@angular/core';
import { AtlasService } from '../atlas.service';
import { lunarFrame, LunarFrame } from '../simulation';
import { Air, HilalVision, clamp, defaults } from '../studio/hilal-vision';
import { CameraConfigurationService, Saved, Setup, boundedISO, defaultSetup } from './camera-configuration.service';
import { ExposureSimulationService, recipes } from './exposure-simulation.service';
import { FieldOfViewService, Aim } from './field-of-view.service';
import { LensCalculationService } from './lens-calculation.service';
import { PhotographyPlannerService } from './photography-planner.service';
import { SensorAnalysisService } from './sensor-analysis.service';
import type { Profile } from '../horizon/horizon-profile.service';

@Injectable({providedIn:'root'})
export class HilalCameraService{
  readonly planner=inject(PhotographyPlannerService);
  readonly db=this.planner.horizon;readonly vision=inject(HilalVision);
  readonly h=this.db.h;readonly ui=this.h.ui;readonly l=this.ui.label;
  readonly configs=inject(CameraConfigurationService);
  readonly setup=this.configs.setup;
  readonly lens=inject(LensCalculationService);
  readonly sensor=inject(SensorAnalysisService);
  readonly field=inject(FieldOfViewService);
  readonly exposure=inject(ExposureSimulationService);
  private readonly atlas=inject(AtlasService);
  readonly frame=this.planner.frame;
  private readonly location=computed(()=>[this.h.site().latitude,this.h.site().longitude].join('/'));
  readonly pitch=linkedSignal<number|null>(()=>{this.location();return null;});
  readonly guide=signal(true);
  readonly optics=computed(()=>this.lens.calculate(this.setup()));
  readonly aim=computed<Aim>(()=>({az:this.db.direction(),alt:this.pitch(),roll:this.setup().roll}));
  readonly shot=computed(()=>this.live(this.setup()));
  readonly history=computed(()=>this.configs.saved().slice().sort((a,b)=>Number(b.star)-Number(a.star)));
  readonly selected=signal<string[]>([]);
  readonly useDates=signal(false);
  private build(s:Setup,f:LunarFrame,next:LunarFrame|null,air:Air,shine:boolean,aim:Aim,p:Profile|null){
    const optics=this.lens.calculate(s),analysis=this.sensor.measure(optics,f);
    const framing=this.field.project(f,optics,aim);
    const first=framing.moon;
    // Freeze both axes for the duration of the exposure even in Moon-follow mode.
    const second=next?this.field.project(next,optics,{...aim,az:framing.az,alt:framing.alt}).moon:null;
    const drift=first&&second?{dx:second.x-first.x,dy:second.y-first.y}:null;
    const effect=this.exposure.simulate(s,optics,analysis,air,drift?Math.hypot(drift.dx,drift.dy):null,f.altitude);
    const visual=s.look<2;
    const field=s.look===0?64:s.look===1?52/this.vision.binoculars():optics.h;
    const visualFrame=visual?this.field.project(f,{...optics,h:field},aim):framing;
    return {s,f,optics,analysis,framing,effect,drift,air,shine,aim,profile:p,visual,field,visualFrame};
  }
  live(s:Setup){
    const f=this.frame();
    return f?this.build(s,f,this.planner.next(),this.vision.air(),this.vision.earthshine(),{...this.aim(),roll:s.roll},this.db.profile()):null;
  }
  compare(item:Saved){
    const t=item.capture;
    if(!this.useDates()||!t)return this.live(item.config);
    const f=lunarFrame(t.instant,t.location);
    if(!f)return null;
    return this.build(item.config,f,lunarFrame(t.instant+1000,t.location),
      t.air,t.shine,{az:t.az,alt:t.alt,roll:item.config.roll},null);
  }
  select(key:string){
    this.selected.update(list=>list.includes(key)?list.filter(k=>k!==key):[...list.slice(-2),key]);
  }
  follow(){this.pitch.set(null);this.db.direction.set(null);}
  preset(i:number){
    const p=recipes[i],s=this.setup();
    this.configs.patch({lens:{...s.lens,aperture:Math.max(s.lens.fastest,p.n)},
      exposure:{...s.exposure,ev:0,iso:boundedISO(p.iso,s.sensor),seconds:p.seconds,kelvin:p.k}});
  }
  look(look:number){
    if(look===2)this.configs.lens({type:2,focal:200,fastest:4,aperture:5.6,focus:0,converter:1,multiplier:1});
    if(look===3)this.configs.lens({type:6,focal:1000,fastest:10,aperture:10,focus:0,converter:1,multiplier:1});
    if(look===5)this.preset(2);
    this.configs.patch({look});
  }
  fromStudio(sim?:{rotation:number;air:number;brightness:number}){
    const v=this.vision,s=this.setup(),mode=v.mode();
    if(sim){
      const air=defaults(),key=sim.air;
      air.cloud=[0,35,92,7,5,0][key]??0;
      if(key===3)air.mist=75;if(key===4)air.dust=80;if(key===5)air.pollution=90;
      v.air.set(air);
    }
    const focal=mode===2?18/Math.tan(25/this.vision.telescope()*Math.PI/180):v.focal();
    this.configs.patch({look:mode<2?mode:mode===2?3:4,roll:sim?.rotation??0,crop:1,
      lens:{...s.lens,type:mode===2?6:s.lens.type,focal:clamp(focal,1,20000),multiplier:1,converter:1,focus:0},
      exposure:{...s.exposure,ev:clamp(v.exposure()+Math.log2(sim?.brightness??1),-6,6)}});
    this.pitch.set(null);
  }
  save(name:string,withDate:boolean){
    const moon=this.db.now()?.moon;
    this.configs.keep(name,withDate?{location:this.h.site(),instant:this.h.simulationTime(),date:this.h.date(),
      az:this.db.direction(),alt:this.pitch(),air:this.vision.air(),shine:this.vision.earthshine(),
      clearance:moon?.clearance??null,complete:moon?.complete??false}:null);
  }
  restore(v:Saved){
    this.configs.set(v.config);
    const t=v.capture;if(!t||!this.atlas.select(t.location))return;
    this.h.setDate(t.date);this.h.simulationTime.set(t.instant);
    this.db.direction.set(t.az);this.pitch.set(t.alt);this.vision.air.set(t.air);this.vision.earthshine.set(t.shine);
  }
  reset(){this.configs.set(defaultSetup);this.follow();}
}
export type Shot=NonNullable<ReturnType<HilalCameraService['live']>>;

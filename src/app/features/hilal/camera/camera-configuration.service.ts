import { Injectable, signal } from '@angular/core';
import { record, save, stored } from '../../../core/remote';
import { validPlace } from '../../../core/location.service';
import type { Location } from '../../../models/astronomy.models';
import { identifier } from '../../../core/workspace';
import { Air, clamp, layers } from '../studio/hilal-vision';

export const bodies=['DSLR','Mirrorless','Compact','Smartphone','Astro camera','Custom sensor'];
export const lenses=['Wide angle','Standard lens','Telephoto','Super telephoto','Macro','Astro lens','Telescope'];
export const aspects=['Native sensor','3:2','4:3','16:9','1:1','9:16'];
export const formats=['RAW','JPEG','TIFF','FITS'];
export const meters=['Matrix metering','Centre weighted','Spot metering'];
export const looks=['Unaided eye','Binoculars','Telephoto','Telescope','High resolution','Twilight photo'];
export interface Sensor{
  type:number;brand:string;model:string;mmX:number;mmY:number;nx:number;ny:number;maxISO:number;
}
export interface Lens{
  type:number;name:string;focal:number;fastest:number;aperture:number;converter:number;multiplier:number;focus:number;
}
export interface Exposure{
  iso:number;seconds:number;ev:number;kelvin:number;meter:number;humidity:number;seeing:number;
}
export interface Setup{
  sensor:Sensor;lens:Lens;exposure:Exposure;aspect:number;format:number;roll:number;look:number;crop:number;
}
export interface Snapshot{
  location:Location;date:string;instant:number;az:number|null;alt:number|null;air:Air;shine:boolean;
  clearance:number|null;complete:boolean;
}
export interface Saved{key:string;name:string;config:Setup;star:boolean;capture:Snapshot|null}
export const library:{sensor:Sensor;url:string}[]=[
  {sensor:{type:1,brand:'Canon',model:'EOS R7',mmX:22.3,mmY:14.8,nx:6960,ny:4640,maxISO:32000},
    url:'https://cam.start.canon/en/C005/manual/html/UG-10_Reference_0100.html'},
  {sensor:{type:0,brand:'Nikon',model:'D850',mmX:35.9,mmY:23.9,nx:8256,ny:5504,maxISO:25600},
    url:'https://imaging.nikon.com/imaging/lineup/dslr/d850/'},
  // Active dimensions derived from 2.4 µm photosites. This device uses gain instead of ISO.
  {sensor:{type:4,brand:'ZWO',model:'ASI178MC',mmX:3096*.0024,mmY:2080*.0024,nx:3096,ny:2080,maxISO:0},
    url:'https://www.zwoastro.com/2019/08/02/asi-planetary-camera-selection-guide/'}
];
export const defaultSetup:Setup={
  sensor:library[0].sensor,
  lens:{type:3,name:'',focal:400,fastest:5.6,aperture:6.3,converter:1,multiplier:1,focus:0},
  exposure:{iso:400,seconds:1/125,ev:0,kelvin:5200,meter:0,humidity:40,seeing:2},
  aspect:0,format:0,roll:0,look:4,crop:1
};
const key='hilal.camera.v15';
const within=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const index=(v:number,n:number)=>Number.isInteger(v)&&within(v,0,n-1);
const label=(v:unknown)=>typeof v==='string'&&v.length<=80;

function valid(s:Setup){
  if(!s?.sensor||!s.lens||!s.exposure)return false;
  const c=s.sensor,l=s.lens,e=s.exposure;
  return index(c.type,bodies.length)&&label(c.brand)&&label(c.model)&&within(c.mmX,.5,100)&&within(c.mmY,.5,100)&&
    [c.nx,c.ny].every(n=>Number.isInteger(n)&&within(n,32,100000))&&(c.maxISO===0||within(c.maxISO,25,4000000))&&
    index(l.type,lenses.length)&&label(l.name)&&within(l.focal,1,20000)&&within(l.fastest,.5,128)&&
    within(l.aperture,l.fastest,128)&&within(l.converter,.3,5)&&within(l.multiplier,.3,5)&&
    within(l.focus,0,10000000)&&(l.focus===0||l.focus*1000>l.focal*l.converter*l.multiplier)&&
    within(e.iso,25,c.maxISO||4000000)&&within(e.seconds,1/64000,600)&&within(e.ev,-6,6)&&within(e.kelvin,1500,15000)&&
    index(e.meter,meters.length)&&within(e.humidity,0,100)&&within(e.seeing,0,20)&&within(s.roll,-180,180)&&
    index(s.format,formats.length)&&index(s.aspect,aspects.length)&&index(s.look,looks.length)&&within(s.crop,1,16);
}
function snapshot(s:Snapshot|null){
  return s===null||!!s&&validPlace(s.location)&&typeof s.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(s.date)&&
    within(s.instant,Date.UTC(1899,11,30),Date.UTC(2101,0,3))&&(s.az===null||within(s.az,0,360))&&
    (s.alt===null||within(s.alt,-90,90))&&typeof s.shine==='boolean'&&!!s.air&&layers.every(([k])=>within(s.air[k],0,100))&&
    (s.clearance===null||within(s.clearance,-180,180))&&typeof s.complete==='boolean';
}
function saved(value:unknown):value is Saved{
  if(!record(value))return false;
  const v=value as unknown as Saved;
  return label(v.key)&&label(v.name)&&typeof v.star==='boolean'&&valid(v.config)&&snapshot(v.capture);
}

@Injectable({providedIn:'root'})
export class CameraConfigurationService {
  private readonly initial=stored(key) as Setup|null;
  private readonly presets=stored(key+'.saved');
  private readonly current=signal<Setup>(this.initial&&valid(this.initial)?this.initial:defaultSetup);
  readonly setup=this.current.asReadonly();
  readonly saved=signal<Saved[]>(Array.isArray(this.presets)?this.presets.filter(saved).slice(0,40):[]);
  readonly temporary=signal(false);readonly invalid=signal(false);
  set(s:Setup){
    if(!valid(s)){this.invalid.set(true);return;}
    this.invalid.set(false);this.current.set(s);
    if(!save(key,s))this.temporary.set(true);
  }
  patch(part:Partial<Setup>){this.set({...this.setup(),...part});}
  sensor(part:Partial<Sensor>){
    const s=this.setup(),sensor={...s.sensor,...part};
    this.patch({sensor,exposure:{...s.exposure,iso:Math.min(s.exposure.iso,sensor.maxISO||4000000)}});
  }
  lens(part:Partial<Lens>){
    const lens={...this.setup().lens,...part};
    lens.aperture=Math.max(lens.fastest,lens.aperture);
    this.patch({lens});
  }
  exposure(part:Partial<Exposure>){this.patch({exposure:{...this.setup().exposure,...part}});}
  private commit(list:Saved[]){
    this.saved.set(list);
    if(!save(key+'.saved',list))this.temporary.set(true);
  }
  keep(name:string,capture:Snapshot|null){
    if(this.saved().length>=40)return;
    const config=this.setup(),fallback=[config.sensor.brand,config.sensor.model,config.lens.focal+' mm'].join(' ');
    this.commit([{key:identifier(),name:(name.trim()||fallback).slice(0,80),config,star:false,capture},...this.saved()]);
  }
  toggle(item:Saved){this.commit(this.saved().map(p=>p.key===item.key?{...p,star:!p.star}:p));}
  remove(item:Saved){this.commit(this.saved().filter(p=>p.key!==item.key));}
}
export const boundedISO=(iso:number,c:Sensor)=>clamp(iso,25,c.maxISO||4000000);

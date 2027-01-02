import { Component, computed, inject, signal } from '@angular/core';
import { HilalCameraService, Shot } from './hilal-camera.service';
import { HilalFramingViewComponent } from './hilal-framing-view.component';
import { library, Saved, Setup, boundedISO, formats } from './camera-configuration.service';

interface Entry{name:string;shot:Shot|null;time:string;mask:string}
@Component({
  selector:'app-camera-comparison',imports:[HilalFramingViewComponent],styleUrl:'./camera.css',
  template:`
    <section class="tray">
      <div class="row spread">
        <h2>{{l('Camera comparison')}}</h2>
        <div class="row">@for(mode of modes;track mode){
          <button [attr.aria-pressed]="index()===$index" (click)="index.set($index)">{{l(mode)}}</button>
        }</div>
      </div>
      @if(index()===2){
        <label class="row"><input type="checkbox" [checked]="cam.useDates()" (change)="cam.useDates.set(!cam.useDates())">{{l('Local date and time')}} · {{l('Observing site')}}</label>
        @if(cam.useDates()){<small>{{l('History note')}}</small>}
      }
      <div class="previews">
        @for(entry of rows();track $index){
          <div class="mini-shot"><bdi>{{entry.name}}</bdi>
            @if(entry.shot;as item){
              <app-hilal-framing-view [shot]="item" [small]="true"/>
              <small>{{entry.time}} · {{ui.angle(item.optics.h,2)}} · Ø {{ui.number(item.analysis.diskX,1,' px')}}</small>
            }@else{<small>{{ui.missing}}</small>}
          </div>
        }
      </div>
      <div class="scroll"><table>
        <thead><tr><th>{{l('Camera')}}</th><th>{{l('Lens')}}</th><th>{{l('Field of view')}}</th>
          <th>{{l('Sampling')}}</th><th>☾ Ø / {{l('Width')}}</th><th>ISO / max</th><th>{{l('Exposure')}}</th><th>Δh</th></tr></thead>
        <tbody>
          @for(entry of rows();track $index){
            @if(entry.shot;as a){
              @let b=a.s.sensor;@let o=a.optics;
              <tr>
                <th><bdi>{{entry.name}}</bdi><small>{{b.brand}} {{b.model}} · {{formats[a.s.format]}} · {{o.nx}} × {{o.ny}}</small></th>
                <td>{{ui.number(o.focal,2,' mm')}} · ƒ/{{ui.number(o.aperture,2)}}</td>
                <td>{{ui.angle(o.h,3)}} × {{ui.angle(o.v,3)}}</td>
                <td>{{ui.number(o.scaleX,3,' ″/px')}}</td>
                <td>{{ui.number(a.analysis.diskX,1)}} / {{ui.number(a.analysis.width,2,' px')}}</td>
                <td>{{a.s.exposure.iso}} / {{b.maxISO||'—'}}</td>
                <td>{{ui.number(a.s.exposure.seconds,7,' s')}} · {{a.s.exposure.ev}} EV</td>
                <td>{{entry.mask}}</td>
              </tr>
            }
          }
        </tbody>
      </table></div>
      <small>{{l('Sampling note')}} {{l('Simulation only')}}</small>
      <h2>{{l('Favorites')}} · {{cam.history().length}} / 40</h2>
      <form class="row" (submit)="$event.preventDefault();save(name.value,capture.checked);name.value=''">
        <label>{{l('Name')}}<input #name maxlength="80" [placeholder]="l('Camera')+' + '+l('Lens')"></label>
        <label class="row"><input type="checkbox" #capture>{{l('Local date and time')}} · {{l('Observing site')}} · {{l('Atmosphere')}}</label>
        <button class="accent" [disabled]="cam.history().length>=40">{{l('Save on this device')}}</button>
      </form>
      <small>{{l('Site privacy')}}</small>
      @for(item of cam.history();track item.key){
        <div class="row spread rule">
          <div>
            <button (click)="cam.configs.toggle(item)" [attr.aria-pressed]="item.star" [attr.aria-label]="l('Favorites')">{{item.star?'★':'☆'}}</button>
            <bdi>{{item.name}}</bdi>
            @if(item.capture;as t){<small>{{t.location.city}} · {{cam.db.stamp(t.instant)}}</small>}
          </div>
          <div class="row">
            <button (click)="cam.select(item.key);index.set(2)" [attr.aria-pressed]="cam.selected().includes(item.key)">{{l('Camera comparison')}}</button>
            <button (click)="cam.configs.sensor(item.config.sensor)">{{l('Camera')}}</button>
            <button (click)="cam.configs.patch({lens:item.config.lens})">{{l('Lens')}}</button>
            <button (click)="applyExposure(item)">{{l('Exposure')}}</button>
            <button (click)="cam.restore(item)">{{l('Apply')}}</button>
            <button (click)="remove(item)">{{l('Remove')}}</button>
          </div>
        </div>
      }@empty{<small>{{l('No results')}}</small>}
    </section>`
})
export class CameraComparisonComponent{
  readonly cam=inject(HilalCameraService);readonly ui=this.cam.ui;readonly l=this.cam.l;readonly formats=formats;
  readonly index=signal(this.cam.selected().length?2:0);
  readonly modes=['Focal length','Native sensor','Favorites'];
  readonly rows=computed<Entry[]>(()=>{
    const s=this.cam.setup(),site=this.cam.h.site(),time=site.city+' · '+this.cam.h.time.format(this.cam.h.simulationTime(),'stamp');
    const mask=this.ui.angle(this.cam.db.now()?.moon.clearance,2);
    const live=(name:string,config:Setup):Entry=>({name,time,mask,shot:this.cam.live({...config,look:4})});
    const rows=[live(this.l('Settings'),s)];
    if(this.index()===0){
      for(const mm of [200,400,600].filter(n=>n!==s.lens.focal)){
        rows.push(live(mm+' mm',{...s,lens:{...s.lens,focal:mm,focus:0}}));
      }
    }else if(this.index()===1){
      for(const {sensor} of library){
        rows.push(live(sensor.model,{...s,sensor,exposure:{...s.exposure,iso:boundedISO(s.exposure.iso,sensor)}}));
      }
    }else{
      for(const item of this.cam.history().filter(v=>this.cam.selected().includes(v.key))){
        const snap=this.cam.useDates()?item.capture:null;
        rows.push({name:item.name,shot:this.cam.compare({...item,config:{...item.config,look:4}}),
          time:snap?snap.location.city+' · '+this.cam.db.stamp(snap.instant):time,
          mask:snap?this.ui.angle(snap.clearance,2)+(snap.complete?'':' *'):mask});
      }
    }
    return rows;
  });
  save(name:string,capture:boolean){
    this.cam.save(name,capture);
    const first=this.cam.configs.saved()[0];
    if(first)this.cam.select(first.key);this.index.set(2);
  }
  applyExposure(item:Saved){
    const e=item.config.exposure,config=this.cam.setup();
    this.cam.configs.patch({exposure:{...e,iso:boundedISO(e.iso,config.sensor)},
      lens:{...config.lens,aperture:Math.max(config.lens.fastest,item.config.lens.aperture)}});
  }
  remove(item:Saved){
    if(!window.confirm(this.l('Remove')+' · '+item.name+' ?'))return;
    if(this.cam.selected().includes(item.key))this.cam.select(item.key);
    this.cam.configs.remove(item);
  }
}

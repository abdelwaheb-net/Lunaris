import { Component, inject, signal } from '@angular/core';
import { HilalHorizonService } from './hilal-horizon.service';

@Component({
  selector:'app-artificial-obstacles',styleUrl:'./horizon.css',
  template:`
    <section class="panel stack">
      <div class="row between"><h2>{{l('Obstacles')}} · {{db.profile().objects.length}} / 200</h2>
        <label class="row"><input type="checkbox" [checked]="obs.enabled()" (change)="obs.enabled.set(!obs.enabled())">{{l('Obstacles')}}</label>
      </div>
      <small>{{l('Manual')}} · {{l('Site privacy')}}</small>
      <form class="fields" (submit)="$event.preventDefault();add(name.value,az.valueAsNumber,d.valueAsNumber,w.valueAsNumber,value.valueAsNumber,base.value)">
        <label>{{l('Name')}}<input #name maxlength="100"></label>
        <label>{{l('Azimuth')}} (°)<input #az type="number" min="0" max="359.9999" step="any" required [value]="initial()"></label>
        <label>{{l('Distance')}} (m)<input #d required type="number" min="1" max="100000" step="any"></label>
        <label>{{l('Angular width')}} (°)<input #w type="number" required min="0.001" max="180" step="any" value="1"></label>
        <label>{{l('Method')}}<select #kind (change)="height.set(kind.value==='height');value.value=''">
          <option value="angle">{{l('Altitude')}} (°)</option>
          <option value="height">{{l('Physical height')}} (m)</option>
        </select></label>
        <label>{{l(height()?'Physical height':'Altitude')}} {{height()?'(m)':'(°)'}}
          <input #value required type="number" step="any" [attr.min]="height()?0.01:-15" [attr.max]="height()?1500:89"></label>
        <label [hidden]="!height()">{{l('Base elevation')}} (m)<input #base type="number" min="-500" max="9000" step="any" [disabled]="!height()"></label>
        <button type="button" (click)="az.value=db.azimuth().toFixed(4)">{{l('Direction')}} · {{ui.angle(db.azimuth(),2)}}</button>
        <button class="primary" [disabled]="db.profile().objects.length>=200">＋ {{l('Save on this device')}}</button>
      </form>
      @if(height()){<small>{{l('Same ground if empty')}}</small>}
      <details>
        <summary>{{l('Import')}} · GeoJSON</summary>
        <p>{{l('Source')}} · GeoJSON Point · WGS84 · <bdi dir="ltr">[longitude, latitude]</bdi></p>
        <p dir="ltr">FeatureCollection → features → properties</p>
        <div class="row">@for(item of schema;track item[0]){<bdi>{{item[0]}} · {{l(item[1])}}</bdi>}</div>
        <small>≤ 2 MB · ≤ 5 000 · 100 km · {{l('Site privacy')}}</small>
        <input type="file" accept=".geojson,.json,application/geo+json" [attr.aria-label]="l('Import')" #file
          (change)="obs.importPoints(db.h.site(),file.files?.[0]);file.value=''">
      </details>
      @if(obs.notice()){<p role="status">{{obs.notice()==='Invalid data'?l('Invalid data'):l('Import')+' · '+obs.notice()}}</p>}
      @if(obs.temporary()){<small role="alert">{{l('Storage unavailable. New entries are temporary.')}}</small>}
      @for(o of db.profile().objects;track o.key){
        <div class="row rule between">
          <div><strong>{{o.name||l('Obstacles')}}</strong> · {{ui.angle(o.azimuth,2)}} · {{ui.number(o.distance,1,' m')}}
            <p>{{l('Altitude')}} {{ui.angle(o.angle,3)}} · {{l('Angular width')}} {{ui.angle(o.width,2)}}
            @if(o.mode==='height'){ · {{ui.number(o.value,2,' m')}} · {{l('Base elevation')}} {{ui.number(o.base,1,' m')}}}</p>
            <small>{{o.source||l('Manual')}} · <bdi>{{o.date}}</bdi></small>
          </div>
          <div class="row"><button (click)="db.aim(o.azimuth)">{{l('Select')}}</button>
            <button (click)="remove(o.key)">{{l('Remove')}}</button></div>
        </div>
      }@empty{<small>{{l('No results')}}</small>}
    </section>`
})
export class ArtificialObstaclesComponent{
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
  readonly obs=this.db.obstacles;readonly height=signal(false);
  readonly initial=signal(+this.db.azimuth().toFixed(4));
  readonly schema=[['name?','Name'],['height (m)','Physical height'],['ele (m)','Base elevation'],
    ['width (m)','Physical width'],['source','Source'],['date (YYYY-MM-DD)','Survey date']];
  add(name:string,azimuth:number,distance:number,width:number,value:number,base:string){
    this.obs.add(this.db.h.site(),{name:name.trim(),azimuth,distance,width,value,mode:this.height()?'height':'angle',
      base:this.height()&&base!==''?Number(base):null});
  }
  remove(id:string){
    const item=this.db.profile().objects.find(o=>o.key===id);
    if(item&&window.confirm(this.l('Remove')+' · '+(item.name||this.ui.angle(item.azimuth))+' ?'))this.obs.remove(item);
  }
}

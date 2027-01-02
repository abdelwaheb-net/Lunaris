import { Component, inject } from '@angular/core';
import { HilalSimulation } from '../hilal-simulation';
import { HilalHorizonService } from './hilal-horizon.service';

@Component({
  selector:'app-horizon-simulator',styleUrl:'./horizon.css',
  template:`
    @let e=h.forecast();
    <section class="panel stack">
      <div class="row controls">
        <label>{{l('Local date')}}<input #dayField type="date" min="1900-01-01" max="2100-12-31" [value]="date()" (change)="change(dayField.value,clock())"></label>
        <label>{{l('Local time')}}<input #clockField type="time" [value]="clock()" (change)="change(date(),clockField.value)"></label>
        <label>{{ui.model}}<select #model (change)="h.select(model.value)">
          @for(m of h.models;track m){<option [selected]="m===h.model()">{{m}}</option>}
        </select></label>
        <div class="row">
          <button (click)="step(-5)">−5 min</button><button class="primary" (click)="play()">{{l(playing()?'Pause':'Play')}}</button><button (click)="step(5)">+5 min</button>
        </div>
        <label>{{l('Playback rate')}}<select #rate (change)="speed.set(+rate.value)">
          @for(x of [1,60,300,900];track x){<option [value]="x" [selected]="x===speed()">×{{x}}</option>}
        </select></label>
      </div>
      <input dir="ltr" #cursor type="range" [attr.aria-label]="l('Local time')" [min]="start()" [max]="end()-1" step="1000" [value]="instant()" (input)="seek(cursor.valueAsNumber)">
      <div class="row">
        <bdi>{{h.time.format(instant(),'clock')}} · {{h.site().timezone}}</bdi>
        <button [disabled]="e.sunset==null" (click)="seek(e.sunset)">{{ui.sunset}} · {{time.format(e.sunset)}}</button>
        <button [disabled]="!e.best" (click)="seek(e.best?.time??null)">{{l('Suggested time')}} · {{time.format(e.best?.time)}}</button>
        <button [disabled]="e.moonset==null" (click)="seek(e.moonset)">{{ui.moonset}} · {{time.format(e.moonset,'stamp')}}</button>
      </div>
      @if(failed()){<p role="alert">{{l('Invalid or ambiguous local time.')}}</p>}
      @if(db.now();as n){
        <div class="stats">
          @for(b of [n.moon,n.sun];track $index){
            <div><span>{{l($first?'Moon':'Sun')}} · {{ui.compass(b.azimuth)}}</span>
              <button (click)="db.aim(b.azimuth)">Az {{ui.angle(b.azimuth,2)}} · h {{ui.angle(b.altitude,2)}}</button>
              <small>{{l('Local clearance')}} · {{ui.angle(b.clearance,2)}} · {{l(b.status)}}</small>
            </div>
          }
        </div>
      }@else{<p>{{ui.missing}}</p>}
    </section>`
})
export class HorizonSimulatorComponent extends HilalSimulation{
  readonly db=inject(HilalHorizonService);
  constructor(){super();this.speed.set(60);}
}

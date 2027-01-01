import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Location } from '../../../models/astronomy.models';
import { AtlasService } from '../atlas.service';
import { evening, localDate } from '../crescent';
import { CrescentVisibilityService } from '../crescent-visibility.service';
import { regions } from '../regions';
import { lunarFrame } from '../simulation';

// Representative city centres from the bundled Natural Earth atlas.
const defaults:typeof regions=[
  regions[0],
  {city:'Riyadh',names:['Riyad','Riyadh','الرياض'],country:'SA',latitude:24.634497,longitude:46.720487,timezone:'Asia/Riyadh'},
  {city:'Istanbul',names:['Istanbul','Istanbul','إسطنبول'],country:'TR',latitude:41.017602,longitude:28.974277,timezone:'Europe/Istanbul'},
  regions[2],
  {city:'Paris',names:['Paris','Paris','باريس'],country:'FR',latitude:48.8566,longitude:2.3522,timezone:'Europe/Paris'}
];
const key=(p:Location)=>[p.latitude,p.longitude,p.elevation,p.timezone].join('/');
export interface SiteVisit {site:Location;date:string;instant:number|null}

@Component({
  selector:'app-location-comparison',
  template:`
    <div class="row between">
      <h2>{{l('Regional forecasts by city')}}</h2>
      <div class="row">
        <button [attr.aria-pressed]="!same()" (click)="same.set(false)">{{ui.sunset}}</button>
        <button [attr.aria-pressed]="same()" (click)="same.set(true)">{{l('Same instant')}}</button>
        <button (click)="pin()" [disabled]="pinned()">＋ {{l('Pin site')}} · {{h.site().city}}</button>
        <button (click)="custom.set([]);hidden.set([])">{{l('Reset')}}</button>
      </div>
    </div>
    <p>{{same()?t('Positions à l’instant simulé, dates et couchers locaux.','Positions at the simulated instant with local dates and settings.','المواضع في لحظة المحاكاة والتواريخ والغروب بالتوقيت المحلي.'):
      t('Positions de la Lune au coucher du Soleil pour la même date civile locale.','Moon positions at sunset on the same local civil date.','موضع القمر عند غروب الشمس في التاريخ المدني المحلي نفسه.')}}</p>
    <div class="table">
      <table>
        <thead><tr><th>{{l('City')}}</th><th>{{l('Local time')}}</th>
          <th>{{l('Altitude')}}</th><th>{{l('Azimuth')}}</th><th>{{l('Elongation')}}</th>
          <th>{{ui.sunset}}</th><th>{{ui.moonset}}</th><th>{{l('Setting interval')}}</th>
          <th>{{h.model()}}</th><th>{{l('Ground view')}}</th></tr></thead>
        <tbody>
          @for(row of rows();track row.id){
            @let e=row.e;
            @let g=row.position;
            @let r=e.results[h.model()];
            <tr>
              <td><b>{{row.site.city}}</b><small><bdi>{{row.site.timezone}}</bdi></small></td>
              <td>{{ui.date(e.date,{month:'short',day:'numeric'})}}<small>{{row.format(row.instant)}}</small></td>
              <td>{{ui.angle(g?.altitude,2)}}</td>
              <td>{{ui.angle(g?.azimuth,2)}} @if(g){<small>{{ui.compass(g.azimuth)}}</small>}</td>
              <td>{{ui.angle(g?.elongation,2)}}</td>
              <td>{{row.format(e.sunset)}}</td><td>{{row.format(e.moonset)}}</td>
              <td>{{ui.number(e.lag,1,' min')}}</td>
              <td><span [attr.data-zone]="h.zone(r.rating)">{{h.rating(r.rating)}} {{r.code}}</span></td>
              <td>
                <button (click)="visit.emit({site:row.site,date:e.date,instant:row.instant})">{{l('Ground view')}} ↗</button>
                <button [disabled]="rows().length<=1" [attr.aria-label]="l('Remove')+' '+row.site.city" (click)="remove(row.id)">×</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <small>{{l('Astronomical forecast')}} · {{l('Weather excluded')}} · {{l('Uncertainty')}}</small>
  `,
  styles:[`
    :host{display:block;min-width:0}h2{margin:0}.row{gap:6px}p{margin-top:9px}
    button{font-size:12px;padding:6px 10px;min-height:34px}
    .table{margin-block:10px 14px}
    small{display:block}td{font-size:13px;padding:10px 7px}
    [data-zone=favorable]{color:#73ead1}[data-zone=uncertain]{color:#ffdb9d}
    [data-zone=unfavorable]{color:#ffacb1}
  `]
})
export class LocationComparisonComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly atlas=inject(AtlasService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly t=this.ui.t;
  readonly instant=input.required<number>();
  readonly visit=output<SiteVisit>();
  readonly same=signal(false);
  readonly custom=signal<Location[]>([]);
  readonly hidden=signal<string[]>([]);
  readonly sites=computed(()=>{
    const cities=defaults.map(p=>({...p,city:p.names[this.ui.index()],country:this.atlas.name(p.country)}));
    return [...cities,...this.custom()].filter(p=>!this.hidden().includes(key(p)));
  });
  readonly pinned=computed(()=>this.sites().some(p=>key(p)===key(this.h.site())));
  // Only the moving positions need to change within a civil day.
  readonly dates=computed(()=>this.sites().map(site=>this.same()
    ?localDate(this.instant(),site.timezone).toString():this.h.date()),
    {equal:(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i])});
  readonly evenings=computed(()=>this.sites().map((site,i)=>{
    const e=evening(this.dates()[i],site);
    const fmt=new Intl.DateTimeFormat(this.ui.locale(),{hourCycle:'h23',timeZone:site.timezone,timeStyle:'short'});
    const format=(at:number|null)=>{
      if(at===null)return '—';
      const date=localDate(at,site.timezone).toString();
      return fmt.format(at)+(date===e.date?'':' · '+this.ui.date(date,{month:'short',day:'numeric'}));
    };
    return {id:key(site),site,e,format};
  }));
  readonly rows=computed(()=>this.evenings().map(item=>{
    if(!this.same())return {...item,instant:item.e.sunset,position:item.e.dusk};
    return {...item,instant:this.instant(),position:lunarFrame(this.instant(),item.site)};
  }));
  pin(){
    const p=this.h.site();
    this.hidden.update(ids=>ids.filter(id=>id!==key(p)));
    if(!this.pinned())this.custom.update(items=>[...items,p]);
  }
  remove(id:string){
    this.hidden.update(ids=>[...ids,id]);
    this.custom.update(items=>items.filter(p=>key(p)!==id));
  }
}

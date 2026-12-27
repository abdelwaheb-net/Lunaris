import { Component, computed, effect, inject, signal } from '@angular/core';
import lookup from '@photostructure/tz-lookup';
import { EarthMapComponent, MapCell, Pair } from '../../shared/earth-map.component';
import { Location } from '../../models/astronomy.models';
import { City, LocationService, validPlace } from '../../core/location.service';
import { Remote } from '../../core/remote';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { Zone, zone } from './visibility-models';
import { evening } from './crescent';
import { regions } from './regions';
import type { Update } from './zones.worker';

const codes = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ '+
  'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR '+
  'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP '+
  'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ '+
  'NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW '+
  'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ '+
  'UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');
const colors={favorable:'#038664',uncertain:'#efaa19',unfavorable:'#cf4362',unknown:'#66728e'};

@Component({
  selector:'app-crescent-map', imports:[EarthMapComponent],
  template:`
    <section class="panel stack">
      <form class="row" id="places" (submit)="$event.preventDefault();search(city.value,country.value)">
        <label>{{t('Pays','Country','البلد')}}
          <select #country (change)="cities.clear()">
            <option value="">{{t('Tous les pays','All countries','كل البلدان')}}</option>
            @for(item of countries();track item.code){<option [value]="item.code">{{item.label}}</option>}
          </select>
        </label>
        <label>{{t('Ville','City','المدينة')}}<input #city type="search" required minlength="2" (input)="cities.clear()"></label>
        <button>{{t('Rechercher','Search','بحث')}}</button>
        <button type="button" (click)="locate()" [disabled]="locating()">{{t('Ma position','Locate me','موقعي')}}</button>
      </form>
      <small>{{t('Le lieu sélectionné est mémorisé sur cet appareil. Les coordonnées servent aussi aux prévisions Open-Meteo.',
        'Your chosen site is saved on this device. Coordinates are also used for Open-Meteo forecasts.',
        'يُحفظ الموقع المحدد على هذا الجهاز وتُستخدم الإحداثيات أيضًا في توقعات الطقس من Open-Meteo.')}}</small>
      @if(locating()||cities.status()==='loading'){<small role="status">{{ui.loading}}</small>}
      @if(failed()||cities.status()==='error'){<p role="alert">{{t('Localisation indisponible. Sélectionnez un point sur la carte.','Location unavailable. Select a map point.','الموقع غير متاح. حدد نقطة على الخريطة.')}}</p>}
      @if(cities.status()==='empty'){<small role="status">{{t('Aucun résultat','No results','لا توجد نتائج')}}</small>}
      @if(cities.data()?.length){
        <div class="row">@for(c of cities.data();track $index){<button (click)="choose(c)">{{c.label}}</button>}</div>
      }
      <div class="row between" id="zones">
        <h2>{{ui.date(h.date())}} · {{h.model()}}</h2>
        <button (click)="world()">{{t('Vue mondiale','World view','العالم')}}</button>
      </div>
      <div class="row legend">
        @for(item of legend(); track item.id){
          <button [attr.aria-pressed]="!filter()||filter()===item.id" (click)="filter.set(filter()===item.id?null:item.id)">
            <i [style.background]="colors[item.id]"></i>{{item.label}}
          </button>
        }
      </div>
      <app-earth-map [cells]="cells()" [points]="points()" [focus]="focus()" [zoom]="zoom()" (pick)="point($event)"/>
      @if(error()){<p class="error">{{t('Grille indisponible. Le calcul ponctuel reste accessible.','Grid unavailable. Point forecasts remain available.','الشبكة غير متاحة. يمكن حساب نقطة محددة.')}}</p>}
      @else if(progress()<100){<progress max="100" [value]="progress()" [attr.aria-label]="ui.loading"></progress>}
      <small>{{t('Chaque couleur donne une estimation au centre de la maille, à la date locale et au niveau de la mer. Cliquez pour recalculer le point et changer le site de Lunaris.',
        'Colors estimate cell centres at sea level on the local date. Click for a point forecast and to change the Lunaris site.',
        'تمثل الألوان تقديرًا لمركز كل خلية عند مستوى البحر بالتاريخ المحلي. انقر لحساب نقطة وتغيير موقع الرصد.')}} @if(grid();as g){ · {{g.step}}° × {{g.step}}°}</small>
      @let e=h.forecast();
      <div class="rule" aria-live="polite">
        <h3>{{h.site().city}} · {{h.rating(h.result().rating)}}</h3>
        <p>{{ui.angle(h.site().latitude,4)}} / {{ui.angle(h.site().longitude,4)}} · <bdi>{{h.site().timezone}}</bdi></p>
        {{ui.sunset}} {{h.time.format(e.sunset)}} · {{ui.moonset}} {{h.time.format(e.moonset,'stamp')}}
        @if(e.best){ · {{ui.compass(e.best.azimuth)}} {{ui.angle(e.best.azimuth)}} · {{h.time.format(e.best.time)}} }
      </div>
      <h3>{{t('Sites de référence, du plus favorable au moins favorable','Reference sites by forecast conditions','مواقع مرجعية حسب أفضلية الظروف')}}</h3>
      <div class="row">
        @for(row of ranked();track row.site.city){
          <button (click)="reference(row.site)"><i [style.background]="colors[row.zone]"></i>{{row.site.names[ui.index()]}} · {{h.rating(row.rating)}}</button>
        }
      </div>
      <small>OpenStreetMap · <a href="https://open-meteo.com/en/docs/geocoding-api">Open-Meteo / GeoNames</a> ·
        {{t('Le fuseau est estimé pour les points choisis et le GPS. Ajustez-le dans les paramètres près des frontières.',
          'Time zones for map points and GPS are estimated. Adjust in settings near borders.',
          'المنطقة الزمنية تقديرية عند اختيار نقطة أو استخدام الموقع. اضبطها في الإعدادات قرب الحدود.')}}</small>
    </section>`,
  styles:[`
    form{align-items:end}form label{flex:1 1 160px;min-width:0}select{width:100%}
    .legend button{font-size:13px;padding:7px 10px}.legend button[aria-pressed=false]{opacity:.68}
    i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-inline-end:8px;border:1px solid #ffffff88}
    progress{width:100%;height:6px;accent-color:#81ebda} h2,h3{margin:0}
  `]
})
export class CrescentMapComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly places=inject(LocationService);
  readonly cities=new Remote<City[]>();
  readonly locating=signal(false);
  readonly failed=signal(false);
  readonly error=signal(false);
  readonly colors=colors;
  readonly progress=signal(0);
  readonly grid=signal<Update|null>(null);
  readonly filter=signal<Zone|null>(null);
  readonly focus=signal<Pair>([15,0]);
  readonly zoom=signal(1);
  readonly countries=computed(()=>{
    const lang=this.ui.locale(), names=new Intl.DisplayNames(lang,{type:'region'});
    return codes.map(code=>({code,label:names.of(code)??code})).sort((a,b)=>a.label.localeCompare(b.label,lang));
  });
  readonly legend=computed<{id:Zone;label:string}[]>(()=>[
    {id:'favorable',label:this.t('Favorables','Favorable','ملائمة')},
    {id:'uncertain',label:this.t('Incertaines','Uncertain','غير مؤكدة')},
    {id:'unfavorable',label:this.t('Défavorables','Unfavorable','غير ملائمة')},
    {id:'unknown',label:this.t('Sans estimation','No estimate','دون تقدير')}
  ]);
  readonly cells=computed<MapCell[]>(()=>{
    const grid=this.grid(),model=this.h.model(),filter=this.filter();
    return grid ? grid.rows.filter(c=>!filter||filter===c.areas[model]).map(c=>({
      center:[c.lat,c.lon] as Pair,halfSize:grid.step/2,color:colors[c.areas[model]]
    })) : [];
  });
  readonly points=computed(()=>{
    const p=this.h.site();
    return [{coordinates:[p.latitude,p.longitude] as Pair,name:p.city,color:'#101f4b',radius:7}];
  });
  readonly ranked=computed(()=>{
    const order=['excellent','good','possible','hard','poor','impossible','unknown'];
    return regions.map(site=>{
      const rating=evening(this.h.date(),site).results[this.h.model()].rating;
      return {site,rating,zone:zone(rating)};
    }).sort((a,b)=>order.indexOf(a.rating)-order.indexOf(b.rating));
  });
  private closed=false;
  constructor(){
    effect(cleanup=>{
      const date=this.h.date();
      this.error.set(false);this.grid.set(null);this.progress.set(0);
      try{
        const worker=new Worker(new URL('./zones.worker',import.meta.url),{type:'module'});
        worker.onmessage=({data}:MessageEvent<Update>)=>{
          if(data.rows.length)this.grid.set(data);
          this.progress.set(data.progress);
          if(data.progress===100)worker.terminate();
        };
        worker.onerror=()=>{this.error.set(true);worker.terminate();};
        worker.postMessage(date);
        cleanup(()=>worker.terminate());
      }catch{this.error.set(true);}
    });
  }
  search(query:string,code:string){
    this.failed.set(false);
    void this.cities.load(signal=>this.places.cities(query,signal,this.ui.locale().slice(0,2),code));
  }
  world(){this.focus.set([15,0]);this.zoom.set(1);}
  reference(site:typeof regions[number]){
    const country=this.countries().find(item=>item.code===site.country)?.label??site.country;
    this.choose({...site,city:site.names[this.ui.index()],country});
  }
  choose(site:Location, center=true){
    if(this.closed)return;
    if(!validPlace(site)){this.failed.set(true);return;}
    this.failed.set(false);this.cities.clear();
    this.h.setDate(this.h.date());
    this.places.selected.set(site);
    if(center){this.focus.set([site.latitude,site.longitude]);this.zoom.set(4);}
  }
  point([latitude,longitude]:Pair,gps=false){
    try{
      this.choose({latitude,longitude,timezone:lookup(latitude,longitude),country:'—',
        city:gps?this.t('Ma position','My location','موقعي'):this.t('Point choisi','Selected point','النقطة المحددة')},gps);
    }catch{this.failed.set(true);}
  }
  locate(){
    if(!navigator.geolocation){this.failed.set(true);return;}
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(p=>{
      this.locating.set(false);
      this.point([p.coords.latitude,p.coords.longitude],true);
    },()=>{this.locating.set(false);this.failed.set(true);},{timeout:12000});
  }
  ngOnDestroy(){this.closed=true;}
}

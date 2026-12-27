import { Component, computed, inject, input, signal } from '@angular/core';
import { AtlasService, continents } from './atlas.service';
import { Remote } from '../../core/remote';
import { City } from '../../core/location.service';
import { CrescentVisibilityService } from './crescent-visibility.service';

@Component({
  selector:'app-hilal-site',
  template:`
    <div class="fields" [class.side]="manual()">
      @if(!manual() || atlas.continent()){
        <label>{{l('Continent')}}<select #area [value]="atlas.continent()" (change)="filter(area.value,'')">
          <option value="">{{l('All')}}</option>
          @for(id of continents;track id){<option [value]="id">{{atlas.name(id)}}</option>}
        </select></label>
      }
      <label>{{l('Country')}}<select #region [value]="atlas.country()" (change)="filter(atlas.continent(),region.value)">
        <option value="">{{l('All countries')}}</option>
        @for(c of atlas.choices();track $index){<option [value]="c.code">{{c.label}}</option>}
      </select></label>
      <form (submit)="$event.preventDefault();search()">
        <label>{{l('City')}}<input type="search" [value]="query()" (input)="edit($any($event.target).value)" [placeholder]="h.site().city"></label>
        <button [attr.aria-label]="l('Search')" [title]="l('Search')"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
      </form>
      <button (click)="gps()" [disabled]="locating()">{{l('Locate me')}}</button>
    </div>
    @if(open()){
      <div class="results">
        @for(c of options();track $index){<button (click)="choose(c)">{{c.label}}</button>}
        @empty {<small>{{external.status()==='loading'?ui.loading:l('No results')}}</small>}
        <button (click)="open.set(false)">{{l('Close')}}</button>
      </div>
    }
    @if(error()||external.status()==='error'||atlas.countries.status()==='error'){<small role="alert" class="warm">{{ui.missing}}</small>}
    @if(manual()){
      @let p=h.site();
      <form class="manual" (submit)="$event.preventDefault();coords(lat.valueAsNumber,lon.valueAsNumber,alt.value)">
        <label>{{l('Latitude')}}<input required type="number" step="any" dir="ltr" min="-90" max="90" #lat [value]="p.latitude"></label>
        <label>{{l('Longitude')}}<input required type="number" step="any" dir="ltr" min="-180" max="180" #lon [value]="p.longitude"></label>
        <label>{{l('Elevation')}} (m)<input type="number" step="any" dir="ltr" min="-500" max="10000" #alt [value]="p.elevation??''" placeholder="0"></label>
        <button>{{l('Apply')}}</button>
      </form>
    }
    <small><bdi>{{h.site().timezone}}</bdi> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> · <a href="https://open-meteo.com/en/docs/geocoding-api" target="_blank" rel="noopener">GeoNames</a></small>`,
  styles:[`
    .fields,form{display:flex;align-items:end;flex-wrap:wrap;gap:8px}.fields>*,form label{flex:1 1 120px;min-width:0}
    form{flex-wrap:nowrap}.fields form{flex-basis:205px}.side{display:grid;grid-template-columns:minmax(0,1fr)}
    .manual{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-block:10px}
    .manual input{padding-inline:7px;width:100%}.results{display:flex;gap:6px;flex-wrap:wrap;margin-block:7px;max-height:210px;overflow:auto}
    .results button{padding:5px 9px;font-size:13px}svg{width:16px;vertical-align:middle;fill:none;stroke:currentColor;stroke-width:1.6}
    small{display:block;margin-top:8px}input,select{width:100%;min-width:0}
  `]
})
export class SiteControlsComponent {
  readonly atlas=inject(AtlasService);
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly manual=input(false);
  readonly continents=Object.keys(continents);
  readonly query=signal('');
  readonly open=signal(false);
  readonly locating=signal(false);
  readonly error=signal(false);
  readonly external=new Remote<City[]>();
  readonly options=computed(()=>{
    const local=this.atlas.local(this.query());
    const codes=this.atlas.continent()?new Set(this.atlas.choices().map(country=>country.code)):null;
    const remote=(this.external.data()??[]).filter(c=>!codes||codes.has(this.atlas.codeAt(c.latitude,c.longitude)));
    return [...remote,...local.filter(c=>!remote.some(r=>r.city===c.city&&r.country===c.country))];
  });
  private closed=false;
  filter(area:string,country:string){
    this.atlas.continent.set(area);this.atlas.country.set(country);this.edit('');this.open.set(!!country);
  }
  edit(text:string){this.external.clear();this.query.set(text);this.open.set(text.trim().length>=2);}
  search(){
    this.open.set(true);
    if(this.query().trim().length<2)return;
    const code=this.atlas.country();
    void this.external.load(signal=>this.atlas.places.cities(this.query(),signal,this.ui.locale().slice(0,2),code.length===2?code:''));
  }
  choose(place:City){this.error.set(!this.atlas.select(place));this.edit('');}
  coords(lat:number,lon:number,height:string){
    const p=this.h.site(),elevation=height===''?undefined:Number(height);
    this.error.set(!(lat===p.latitude&&lon===p.longitude?this.atlas.select({...p,elevation}):this.atlas.point(lat,lon,elevation)));
    this.open.set(false);
  }
  gps(){
    if(!navigator.geolocation){this.error.set(true);return;}
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      if(this.closed)return;
      this.locating.set(false);this.filter('','');this.error.set(!this.atlas.point(c.latitude,c.longitude,c.altitude??undefined));
    },()=>{this.locating.set(false);this.error.set(true);},{timeout:15000});
  }
  ngOnDestroy(){this.closed=true;}
}

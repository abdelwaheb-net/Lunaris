import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { config, dayMs, hour } from '../../core/config';
import { SkyForecastService, WeatherPoint } from '../../core/observation-planner.service';
import { getJson, record, Remote } from '../../core/remote';
import { CrescentVisibilityService } from './crescent-visibility.service';

interface AirPoint { dust: number | null; aod: number | null }
type Sample<T> = {instant:number; value:T};

@Component({
  selector:'app-hilal-weather',
  template:`
    <section class="panel" id="weather">
      <div class="row between">
        <h2>{{ t('Météo prévue','Forecast weather','توقعات الطقس') }}</h2>
        @if (eligible()) {<button (click)="refresh()">{{t('Actualiser','Refresh','تحديث')}}</button>}
      </div>
      @let w = weather.data();
      @let a = air.data();
      @if(w || a){
        <p>{{time.format(w?.instant ?? a?.instant,'stamp')}} · {{time.place().city}}</p>
        @if(w?.value?.cloud != null){
          <p class="tag">{{summary()}}</p>
        }
        @if(full() || !w){
          <div class="grid">
            @for (row of metrics(); track $index) {
              <div class="row rule between"><span>{{row[0]}}</span><bdi>{{row[1]}}</bdi></div>
            }
          </div>
          <small>{{t('La visibilité horizontale ne mesure pas la transparence vers le croissant. Une profondeur optique élevée signale davantage d’aérosols.',
            'Horizontal visibility does not measure transparency toward the crescent. Higher optical depth indicates more aerosols.',
            'الرؤية الأفقية لا تقيس صفاء السماء باتجاه الهلال. ارتفاع العمق البصري يدل على زيادة الهباء الجوي.')}}</small>
        } @else {
          <p>{{t('Nuages','Cloud cover','الغيوم')}} · {{ui.number(w?.value?.cloud,0,' %')}} · {{t('Visibilité','Visibility','الرؤية')}} · {{visibility()}}</p>
        }
      } @else if(loading()) {<p role="status">{{ui.loading}}</p>}
      @else { <p role="status">{{t('Aucune prévision météo disponible pour cette soirée.','No weather forecast available for this evening.','لا تتوفر توقعات الطقس لهذه الأمسية.')}}</p> }
      <p><small><a href="https://open-meteo.com/en/docs" target="_blank" rel="noopener">Open-Meteo</a> ·
        <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noopener">CAMS ENSEMBLE / Open-Meteo</a>
        · {{t('Prévisions horaires indépendantes du calcul astronomique.','Hourly forecasts independent of the astronomical model.','توقعات ساعية مستقلة عن الحساب الفلكي.')}}</small></p>
    </section>`,
  styles:['.grid{gap:0 22px}.rule{font-size:14px}.row h2{margin:0}.row+p{margin-top:10px}']
})
export class HilalWeatherComponent {
  readonly h = inject(CrescentVisibilityService);
  readonly ui = this.h.ui;
  readonly time = this.h.time;
  readonly t = this.ui.t;
  private readonly sky = inject(SkyForecastService);
  readonly weather = new Remote<Sample<WeatherPoint> | null>();
  readonly air = new Remote<Sample<AirPoint> | null>();
  readonly at = input<number|null>(null);
  readonly target = computed(() => this.at() ?? this.h.forecast().best?.time ?? this.h.forecast().sunset);
  readonly loading = computed(() => this.weather.status()==='loading'||this.air.status()==='loading');
  readonly eligible = computed(() => {
    const target = this.target(), now = this.time.minute();
    return target != null && target >= now && target-now < 16*dayMs;
  });
  readonly full = computed(()=>this.h.level()!=='beginner' || this.detailed());
  readonly detailed = input(false);
  readonly visibility = computed(()=>{
    const v = this.weather.data()?.value.visibility;
    return v == null ? this.ui.missing : this.ui.prefs.distance(v/1000,1);
  });
  readonly summary = computed(()=>{
    const c = this.weather.data()?.value.cloud;
    if (c == null) return this.ui.missing;
    return c < 25 ? this.t('Peu de nuages','Low cloud cover','غيوم قليلة') :
      c < 75 ? this.t('Ciel partiellement couvert','Partly cloudy','غائم جزئيًا') :
      this.t('Nuages très présents, observation compromise','Heavy cloud may obstruct the view','قد تحجب الغيوم الكثيفة الرؤية');
  });
  readonly metrics = computed(()=>{
    const w=this.weather.data()?.value,a=this.air.data()?.value,t=this.t;
    const value=(n:number|null|undefined,unit='',digits=0)=>n==null?this.ui.missing:this.ui.number(n,digits,unit);
    return [
      [t('Nébulosité','Cloud cover','الغيوم'),value(w?.cloud,' %')],
      [t('Humidité','Humidity','الرطوبة'),value(w?.humidity,' %')],
      [t('Visibilité horizontale','Horizontal visibility','الرؤية الأفقية'),this.visibility()],
      [t('Transparence directe','Direct sky transparency','شفافية السماء المباشرة'),this.ui.missing],
      [t('Poussières','Dust','الغبار'),value(a?.dust,' µg/m³',1)],
      [t('Profondeur optique à 550 nm','Aerosol optical depth at 550 nm','العمق البصري عند ٥٥٠ نانومتر'),value(a?.aod,'',3)]
    ];
  });
  constructor() {
    effect(()=>{
      this.time.place(); this.target(); this.eligible();
      untracked(()=>this.refresh());
    });
  }
  refresh(){
    this.weather.clear(); this.air.clear();
    const at=this.target();
    if (at==null||!this.eligible()) return;
    const days=Math.min(16, Math.ceil((at-Date.now())/dayMs)+2);
    void this.weather.load(async signal => (await this.sky.hourly(signal,days)).find(row=>Math.abs(row.instant-at)<=hour/2)??null);
    if (at-Date.now() > 5*dayMs) return;
    const {latitude,longitude}=this.time.place();
    const q=new URLSearchParams({latitude:latitude.toFixed(4),longitude:longitude.toFixed(4),
      hourly:'dust,aerosol_optical_depth',timeformat:'unixtime',forecast_days:'5'});
    void this.air.load(async signal=>{
      const body=await getJson(config.airQuality+'?'+q,signal);
      if(!record(body)||!record(body['hourly']))return null;
      const table=body['hourly'],times=table['time'];
      if(!Array.isArray(times))return null;
      const i=times.findIndex(v=>typeof v==='number' && Math.abs(v*1000-at)<=hour/2);
      if(i===-1)return null;
      const read=(key:string)=>{
        const list=table[key], v=Array.isArray(list)?list[i]:null;
        return typeof v==='number' && Number.isFinite(v) && v>=0?v:null;
      };
      const dust=read('dust'),aod=read('aerosol_optical_depth');
      return dust==null && aod==null?null:{instant:times[i]*1000,value:{dust,aod}};
    });
  }
}

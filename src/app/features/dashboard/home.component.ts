import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AstronomicalEventsService } from '../../core/astronomical-events.service';
import { EphemerisService } from '../../core/luminaries.service';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { SkyEvent } from '../../models/platform';
import { MoonDiscComponent } from '../../shared/moon-disc.component';
import { CrescentVisibilityService } from '../hilal/crescent-visibility.service';

@Component({
  imports:[RouterLink,MoonDiscComponent],
  templateUrl:'./home.component.html',styleUrl:'./home.component.css'
})
export class HomeComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly core=inject(EphemerisService);
  readonly time=this.core.time;
  readonly conditions=inject(ObservationConditionsService);
  readonly events=inject(AstronomicalEventsService).upcoming;
  readonly state=computed(()=>{
    const t=this.t;
    const labels:Record<string,string>={
      'Jour':t('Jour','Daylight','نهار'),
      'Crépuscule civil':t('Crépuscule civil','Civil twilight','الشفق المدني'),
      'Crépuscule nautique':t('Crépuscule nautique','Nautical twilight','الشفق البحري'),
      'Crépuscule astronomique':t('Crépuscule astronomique','Astronomical twilight','الشفق الفلكي'),
      'Nuit avec Lune':t('Nuit avec Lune','Moonlit night','ليلة مقمرة'),
      'Nuit sans Lune':t('Nuit sans Lune','Moonless night','ليلة بلا قمر')
    };
    return labels[this.conditions.label()];
  });
  readonly bodies=computed(()=>{
    const sky=this.core.sky(), day=this.core.day();
    return (['sun','moon'] as const).map(key=>({
      key, name:key==='sun'?this.t('Soleil','Sun','الشمس'):this.t('Lune','Moon','القمر'),
      altitude:sky[key].altitude,azimuth:sky[key].azimuth,
      rise:day[key].events.find(x=>x.rising)?.time,set:day[key].events.find(x=>!x.rising)?.time
    }));
  });
  eventTitle(e:SkyEvent){
    const t=this.t;
    if(e.type==='full')return t('Pleine lune','Full moon','البدر');
    if(e.type==='new')return t('Nouvelle lune','New moon','المحاق');
    if(e.type==='eclipse')return t(e.title,'Eclipse','ظاهرة كسوف أو خسوف');
    if(e.title.includes('nuit'))return t('Début de nuit astronomique','Astronomical night begins','بداية الليل الفلكي');
    if(e.title.includes('Soleil'))return e.title.startsWith('Lever')?t('Lever du Soleil','Sunrise','شروق الشمس'):this.ui.sunset;
    return e.title.startsWith('Lever')?t('Lever de la Lune','Moonrise','طلوع القمر'):this.ui.moonset;
  }
}

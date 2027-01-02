import { HorizonSummaryComponent } from './horizon/horizon-summary.component';
import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { navigation } from '../../core/navigation';
import { ExpertiseSelectorComponent } from '../../shared/expertise-selector.component';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { HilalWeatherComponent } from './weather.component';
import { ComparisonComponent } from './comparison.component';
import { CrescentMapComponent } from './map.component';
import { CrescentCalendarComponent } from './calendar.component';
import { CrescentHistoryComponent } from './history.component';
import { localDate, opportunity } from './crescent';

@Component({
  imports:[HorizonSummaryComponent,RouterLink,ExpertiseSelectorComponent,HilalWeatherComponent,ComparisonComponent,
    CrescentMapComponent,CrescentCalendarComponent,CrescentHistoryComponent],
  templateUrl:'./hilal.component.html',
  styleUrl:'./hilal.component.css'
})
export class HilalComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly time=this.h.time;
  readonly path=inject(ActivatedRoute).snapshot.routeConfig?.path ?? 'hilal';
  readonly page=this.path.split('/').at(-1);
  readonly title=(path:string)=>this.ui.labels()[path] ?? navigation.find(r=>r.path===path)?.title ?? path;
  readonly tabs=['hilal/camera','hilal/horizon','hilal/intelligence','hilal','hilal/assistant','hilal/studio','hilal/simulateur','hilal/carte','hilal/calendrier','hilal/historique','hilal/modeles'];
  readonly available=computed(()=>opportunity(this.h.forecast(),this.h.model()));
  readonly details=computed(()=>{
    const e=this.h.forecast(),d=e.dusk,b=e.best,u=this.ui,t=this.t;
    const rows=[
      [u.sunset,this.time.format(e.sunset)],
      [u.moonset,this.formatSet(e.moonset)],
      [t('Écart entre couchers','Setting interval','المكث'),u.number(e.lag,1,t(' min',' min',' د'))],
      [t('Âge au coucher du Soleil','Age at sunset','العمر وقت الغروب'),u.number(e.age,1,t(' h',' h',' س'))],
      [t('Hauteur au coucher du Soleil','Altitude at sunset','الارتفاع وقت الغروب'),u.angle(d?.altitude,2)],
      [t('Élongation apparente au coucher','Apparent elongation at sunset','الاستطالة الظاهرية عند الغروب'),u.angle(d?.elongation,2)],
      [t('Épaisseur au coucher','Width at sunset','السُمك وقت الغروب'),u.number(d?.width,3,'′')]
    ];
    if(this.h.level()==='expert' && b)rows.push(
      ['ARCL · '+t('apparente','apparent','ظاهرية'),u.angle(b.elongation,3)],
      ['ARCV · '+t('apparente','apparent','ظاهري'),u.angle(b.apparentArc,3)],
      ['|DAZ|',u.angle(b.daz,3)],['W',u.number(b.width,4,'′')],
      [t('Hauteur topocentrique','Topocentric altitude','الارتفاع المحلي'),u.angle(b.altitude,3)],
      [t('Azimut','Azimuth','السمت'),u.angle(b.azimuth,3)]);
    return rows;
  });
  constructor(){
    if (this.page==='prochaine') this.h.followNext();
    if (this.page==='carte') this.h.setDate(this.h.date());
  }
  formatSet(value:number|null){
    return this.time.format(value,value!=null && localDate(value,this.time.place().timezone).toString()!==this.h.date()?'stamp':'hour');
  }
}

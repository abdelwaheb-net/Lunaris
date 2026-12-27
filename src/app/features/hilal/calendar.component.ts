import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Temporal } from '@js-temporal/polyfill';
import { dayMs } from '../../core/config';
import { JournalService } from '../community/journal.service';
import { CrescentObservationService } from './crescent-observation.service';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { HijriCalendarService } from './hijri-calendar.service';

@Component({
  selector:'app-crescent-calendar',imports:[RouterLink],
  providers:[HijriCalendarService,JournalService,CrescentObservationService],
  templateUrl:'./calendar.component.html',
  styles:[`
    .month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center}
    .month button{padding:7px 0;position:relative}.month small{display:block}.month button span{color:#8ff2dd}
    .muted{color:#93a4c0}.month .new{border-color:#77ecd3}
    .year{display:grid;grid-template-columns:minmax(230px,.82fr) minmax(0,2fr);gap:18px;align-items:start}
    .months{display:grid;gap:5px}.months button{text-align:start;display:flex;justify-content:space-between;align-items:center;gap:5px}
    .months small{font-size:11px}.months [aria-pressed=true] small{color:white}
    .row h2,.row h3,.rule p{margin:0}.rule bdi{font-size:14px}.rule small{display:block}
    @media(max-width:880px){.year{grid-template-columns:1fr}.months{grid-template-columns:repeat(auto-fit,minmax(min(132px,100%),1fr))}.months button{display:grid;gap:0;padding:8px}.month{gap:3px}}
  `]
})
export class CrescentCalendarComponent {
  readonly gregorian=input(false);
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly cal=inject(HijriCalendarService);
  readonly obs=inject(CrescentObservationService);
  readonly fragment=toSignal(inject(ActivatedRoute).fragment);
  readonly names=computed(()=>this.t(
    'Muharram|Safar|Rabia al-awwal|Rabia ath-thani|Joumada al-oula|Joumada ath-thania|Rajab|Chaabane|Ramadan|Chawwal|Dhul-Qi’da|Dhul-Hijja',
    'Muharram|Safar|Rabi I|Rabi II|Jumada I|Jumada II|Rajab|Sha’ban|Ramadan|Shawwal|Dhul-Qi’dah|Dhul-Hijjah',
    'محرم|صفر|ربيع الأول|ربيع الآخر|جمادى الأولى|جمادى الآخرة|رجب|شعبان|رمضان|شوال|ذو القعدة|ذو الحجة').split('|'));
  readonly weekdays=computed(()=>this.cal.days().slice(0,7).map(d=>this.ui.date(d.iso,{weekday:'short'})));
  readonly selected=linkedSignal(()=>{
    const fragment=this.fragment();
    if(fragment && /^m([1-9]|1[0-2])$/.test(fragment))return Number(fragment.slice(1));
    const date=Date.parse(this.h.date()+'T12:00:00Z');
    return this.cal.months().findLast(row=>row.conjunction<=date)?.month??1;
  });
  readonly month=computed(()=>this.cal.estimates().find(m=>m.month===this.selected()));
  readonly regional=computed(()=>{
    const row=this.month();
    return row?this.cal.regional(row.conjunction):[];
  });
  readonly reports=computed(()=>{
    const month=this.month();
    return month?this.obs.reports().filter(r=>r.hilal.instant>=month.conjunction&&r.hilal.instant<month.conjunction+3*dayMs):[];
  });
  readonly official=computed(()=>this.obs.feed.data()?.announcements.filter(a=>a.year===this.cal.year()&&a.month===this.selected())??[]);
  readonly calculated=computed(()=>{this.cal.months();this.h.model();return Date.now();});
  move(months:number){this.h.setDate(this.cal.selected().add({months}).toString());}
  moveYear(delta:number){
    const mid=this.cal.months()[5];
    if(mid)this.h.setDate(new Date(mid.conjunction+delta*354*dayMs).toISOString().slice(0,10));
  }
  dates(values:string[],delta=0){
    return values.map(date=>this.ui.date(Temporal.PlainDate.from(date).add({days:delta}).toString())).join(' / ')||this.ui.missing;
  }
}

import { computed, inject, Injectable, signal } from '@angular/core';
import { Body } from 'astronomy-engine';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { PreferencesService } from '../../core/preferences.service';
import { EphemerisService, LunarCalculationsService } from '../../core/luminaries.service';
import { minute } from '../../core/config';

@Injectable({providedIn:'root'})
export class PhotographyService {
  readonly core=inject(EphemerisService);
  readonly lunar=inject(LunarCalculationsService);
  readonly prefs=inject(PreferencesService);
  readonly conditions=inject(ObservationConditionsService);
  readonly target=signal<Body|null>(null);
  readonly exposure=computed(()=>{
    const {focal,crop}=this.prefs.value();
    return 500/(focal*crop);
  });
  readonly subject=computed(()=>this.conditions.remaining().find(t=>t.id===this.target()));
  readonly darkWindows=computed(()=>{
    const windows:{start:number;end:number}[]=[];
    for (const s of this.conditions.samples()) {
      if (s.sun>-18 || s.moon>=0 || s.time<this.core.time.minute())continue;
      const previous=windows.at(-1);
      if (previous && s.time-previous.end===10*minute)previous.end=s.time;
      else windows.push({start:s.time,end:s.time});
    }
    return windows;
  });
}

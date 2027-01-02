import { Injectable, computed, inject } from '@angular/core';
import { Preferences } from '../../../models/platform';
import { HilalVision } from '../studio/hilal-vision';
import { modes } from '../simulation';
import { Model } from '../visibility-models';
import { Analysis, HilalIntelligenceService } from './hilal-intelligence.service';

export interface Forecast extends Analysis{
  model:Model;mode:number;level:Preferences['expertise'];instant:number;
}
@Injectable({providedIn:'root'})
export class HilalForecastService {
  readonly engine=inject(HilalIntelligenceService);
  readonly h=this.engine.h;
  readonly ui=this.h.ui;
  readonly mode=inject(HilalVision).mode;
  readonly modes=modes;
  readonly studio=computed(()=>this.mode()===0?'ground':'vision');
  readonly card=computed<Forecast>(()=>({...this.engine.current(),model:this.h.model(),mode:this.mode(),
    level:this.h.level(),instant:this.h.simulationTime()}));
  readonly favorites=this.engine.atlas.places.saved;
  readonly bookmarked=computed(()=>this.favorites().some(p=>p.latitude===this.h.site().latitude&&p.longitude===this.h.site().longitude));
  pin(){this.engine.atlas.places.bookmark();}
  restore(a:Forecast){
    this.engine.use(a,a.instant);
    this.h.select(a.model);
    this.ui.prefs.patch({expertise:a.level});
    this.mode.set(a.mode);
  }
}

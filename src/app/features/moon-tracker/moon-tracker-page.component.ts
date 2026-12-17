import { Component, computed, inject } from '@angular/core';
import { MoonTrackerComponent } from './moon-tracker.component';
import { LunarCalculationsService, EphemerisService } from '../../core/luminaries.service';
import { PreferencesService } from '../../core/preferences.service';
import { MoonDiscComponent } from '../../shared/moon-disc.component';

@Component({
  imports: [MoonTrackerComponent, MoonDiscComponent],
  template: `
    <section class="module stack">
      <div class="panel row between">
        <div>
          <p class="kicker">Observatoire lunaire · {{ time.place().city }}</p>
          <h1>{{ lunar.phaseName(sky().phase) }}</h1>
          <p>{{ (sky().illumination*100).toFixed(1) }} % éclairée · {{ sky().age.toFixed(1) }} jours · {{ prefs.distance(sky().distance) }}</p>
          <p>Pleine lune · {{ time.format(sky().nextFull,'stamp') }}<br>Nouvelle lune · {{ time.format(sky().nextNew,'stamp') }}</p>
        </div>
        <app-moon-disc style="width:min(36vw,180px)" [phase]="sky().phase" [fraction]="sky().illumination"/>
      </div>
      <app-moon-tracker [location]="time.place()" [moment]="moment()" />
    </section>`
})
export class MoonComponent {
  readonly time = inject(EphemerisService).time;
  readonly lunar = inject(LunarCalculationsService);
  readonly prefs = inject(PreferencesService);
  readonly sky = this.lunar.current;
  readonly moment = computed(() => new Date(this.time.minute()));
}

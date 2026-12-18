import { Component, HostListener, computed, effect, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { navigation as destinations } from '../../core/navigation';
import { RouterLink } from '@angular/router';
import { AstronomyService } from '../../core/astronomy.service';
import { AstronomicalEventsService } from '../../core/astronomical-events.service';
import { EphemerisService, SolarCalculationsService } from '../../core/luminaries.service';
import { ObservationConditionsService } from '../../core/observation-conditions.service';
import { SpaceWeatherService } from '../space-weather/space-weather.service';
import { SolarMapComponent } from '../solar-map/solar-map.component';
import { MoonTrackerComponent } from '../moon-tracker/moon-tracker.component';
import { MoonDiscComponent } from '../../shared/moon-disc.component';
import { SunCurveComponent } from '../../shared/sun-curve.component';
import { ResearchOverviewComponent } from './research-overview.component';

@Component({
  imports: [DecimalPipe, RouterLink, MoonDiscComponent, SunCurveComponent, SolarMapComponent, MoonTrackerComponent, ResearchOverviewComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['../../app.component.css','./dashboard.component.css']
})
export class DashboardComponent {
  readonly shortcuts=destinations.filter(item=>['planetarium','assistant','espace-profond','connaissances','decouverte','conception'].includes(item.path));
  private readonly astronomy = inject(AstronomyService);
  readonly core = inject(EphemerisService);
  readonly time = this.core.time;
  readonly conditions = inject(ObservationConditionsService);
  readonly events = inject(AstronomicalEventsService).upcoming;
  readonly weather = inject(SpaceWeatherService);
  readonly prayers = inject(SolarCalculationsService).prayers;
  readonly prayerMode = signal(false);
  readonly skyImmersive = signal(false);
  readonly selected = this.time.place;
  readonly now = computed(() => new Date(this.time.minute()));
  readonly sun = computed(() => this.astronomy.sun(this.now(), this.selected()));
  readonly moon = computed(() => this.astronomy.moon(this.now(), this.selected()));
  readonly phaseName = computed(() => this.astronomy.phaseName(this.moon().phase));
  readonly sunAltitudeDeg = computed(() => this.core.sky().sun.altitude);
  readonly moonAltitudeDeg = computed(() => this.core.sky().moon.altitude);
  readonly localSkyTime = computed(() => this.time.format(this.time.now(),'clock'));
  readonly dateLabel = computed(() => this.time.format(this.time.minute(),'date'));
  readonly daylight = computed(() => this.core.day().daylight);
  readonly twilights = computed(() => {
    const day = this.core.day();
    return [
      {name:'Civil · −6°', times:day.civil},
      {name:'Nautique · −12°', times:day.nautical},
      {name:'Astronomique · −18°', times:day.astronomical}
    ];
  });
  constructor() {
    this.weather.refreshKp();
    effect(cleanup => {
      if (!this.skyImmersive()) return;
      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      cleanup(() => { document.body.style.overflow = previous; });
    });
  }
  openSkyImmersive() { this.skyImmersive.set(true); }
  @HostListener('document:keydown.escape')
  closeSkyImmersive() { this.skyImmersive.set(false); }
  skyX(azimuth: number) { return Math.max(2.5, Math.min(97.5, azimuth / 3.6)); }
  skyY(radians: number) { return radians < 0 ? 87 : 76 - radians * 120 / Math.PI; }
  horizonLabel(radians: number) { return radians < 0 ? 'Sous l’horizon' : 'Au-dessus de l’horizon'; }
  compassDirection(az: number) { return ['N','NE','E','SE','S','SO','O','NO'][Math.round(az/45)%8]; }
  formatSkyTime(date: Date | null) { return this.time.format(date?.getTime()); }
  formatDuration(minutes: number) { return this.astronomy.formatDuration(minutes); }
}

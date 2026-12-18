import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { LookupComponent } from './features/lookup/lookup.component';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { navigation as destinations } from './core/navigation';
import { normalize } from './core/body-facts';
import { VoiceComponent } from './features/voice/voice.component';
import { navigationLabels } from './core/navigation-labels';
import { PreferencesService } from './core/preferences.service';
import { LocationPickerComponent } from './shared/location-picker.component';
import { AstronomicalTimeService } from './core/astronomical-time.service';
import { LiveMapComponent } from './features/live-map/live-map.component';
import { NotificationService } from './features/notifications/notifications.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, LocationPickerComponent, LiveMapComponent, VoiceComponent, LookupComponent],
  host: {'(window:keydown.control.k)':'lookup($event)','(window:keydown.meta.k)':'lookup($event)'},
  templateUrl: './app.component.html', styleUrl: './shell.css'
})
export class AppComponent {
  private readonly dialog=viewChild.required<ElementRef<HTMLDialogElement>>('lookupDialog');
  readonly searchOpen=signal(false);
  lookup(event?:Event){
    if(this.liveMapOpen()||this.immersive())return;
    event?.preventDefault();
    if(this.searchOpen())return;
    this.menu.set(false);
    this.searchOpen.set(true);
    this.dialog().nativeElement.showModal();
  }
  readonly filter=signal('');
  readonly routes=computed(()=>{
    const query=normalize(this.filter());
    return destinations.filter(item=>normalize([item.title,item.path,this.labels().destinations[item.path]].join(' ')).includes(query));
  });
  private readonly preferences = inject(PreferencesService);
  readonly locale = computed(() => this.preferences.value().locale);
  readonly labels = computed(() => navigationLabels[this.locale()]);
  readonly time = inject(AstronomicalTimeService);
  readonly alerts = inject(NotificationService);
  readonly selected = this.time.place;
  readonly navigation = signal<'idle' | 'loading' | 'error'>('idle');
  readonly menu = signal(false);
  readonly liveMapOpen = signal(false);
  readonly path = signal('');
  readonly immersive = computed(() => this.path() === '/observatoire');
  constructor() {
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.filter.set('');
        this.menu.set(false);
        this.navigation.set('loading');
      } else if (event instanceof NavigationError) this.navigation.set('error');
      else if (event instanceof NavigationEnd || event instanceof NavigationCancel) {
        if (event instanceof NavigationEnd) this.path.set(event.urlAfterRedirects.split(/[?#]/)[0]);
        this.navigation.set('idle');
      }
    });
    effect(cleanup => {
      if (!this.liveMapOpen() && !this.immersive()) return;
      const previous = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      cleanup(() => { document.body.style.overflow = previous; });
    });
  }
  openLiveMap(dialog: HTMLDialogElement) {
    this.menu.set(false);
    this.liveMapOpen.set(true);
    dialog.showModal();
  }
}


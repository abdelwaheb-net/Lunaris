import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { LookupComponent } from './features/lookup/lookup.component';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { menuGroups } from './core/menu';
import { LunarisText } from './core/lunaris-text';
import { VoiceComponent } from './features/voice/voice.component';
import { navigationLabels } from './core/navigation-labels';
import { PreferencesService } from './core/preferences.service';
import { LocationPickerComponent } from './shared/location-picker.component';
import { AstronomicalTimeService } from './core/astronomical-time.service';
import { LiveMapComponent } from './features/live-map/live-map.component';
import { NotificationService } from './features/notifications/notifications.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, LocationPickerComponent, LiveMapComponent, VoiceComponent, LookupComponent],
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
  readonly ui=inject(LunarisText);
  readonly t=this.ui.t;
  readonly languages=[{id:'fr-FR',label:'Français'},{id:'en-GB',label:'English'},{id:'ar-TN',label:'العربية'}] as const;
  readonly groups=computed(()=>menuGroups(this.ui,this.filter()));
  readonly current=signal('');
  readonly active=computed(()=>{
    const groups=menuGroups(this.ui,'');
    const find=(key:string)=>groups.find(g=>[...g.links,...g.more].some(item=>item.url===key));
    return find(this.current()) ?? find(this.path().slice(1));
  });
  readonly expanded=signal<number|null>(null);
  readonly extraActive=computed(()=>this.active()?.more.some(item=>item.path===this.path().slice(1))??false);
  readonly contrast=computed(()=>this.preferences.value().appearance==='contrast');
  toggle(index:number) {
    this.expanded.set((this.expanded()??this.active()?.index)===index ? -1 : index);
  }
  showMenu() {
    this.menu.set(true);
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.close-menu')?.focus());
  }
  closeMenu() {
    if(!this.menu())return;
    this.menu.set(false);
    requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('button.menu')?.focus());
  }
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
    const wide=window.matchMedia('(min-width:941px)');
    wide.addEventListener('change',()=>this.menu.set(false));
    inject(Router).events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.filter.set('');
        this.menu.set(false);
        this.navigation.set('loading');
      } else if (event instanceof NavigationError) this.navigation.set('error');
      else if (event instanceof NavigationEnd || event instanceof NavigationCancel) {
        if (event instanceof NavigationEnd) {
          this.path.set(event.urlAfterRedirects.split(/[?#]/)[0]);
          this.current.set(event.urlAfterRedirects.replace(/\?[^#]*/,'').slice(1));
          this.expanded.set(null);
        }
        this.navigation.set('idle');
      }
    });
    effect(()=>{
      document.documentElement.lang=this.locale();
      document.documentElement.dir=this.locale()==='ar-TN'?'rtl':'ltr';
      const path=this.path().slice(1);
      const title=path===''?'Crescent Intelligence':this.labels().destinations[path] ??
        menuGroups(this.ui,'').flatMap(g=>[...g.links,...g.more]).find(d=>d.url===path)?.title;
      if(title)document.title=title+' · Lunaris 11.0';
    });
    effect(cleanup => {
      if (!this.liveMapOpen() && !this.immersive() && !this.menu()) return;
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


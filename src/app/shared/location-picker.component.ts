import { Component, inject } from '@angular/core';
import { LocationService, City } from '../core/location.service';
import { LunarisText } from '../core/lunaris-text';
import { Remote } from '../core/remote';

@Component({
  selector: 'app-location-picker',
  template: `
    <button class="location-pick" popovertarget="locations" [attr.aria-label]="ui.location">
      <svg viewBox="0 0 24 24"><path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z"/></svg>
      <span>{{ places.selected().city }}</span> ⌄
    </button>
    <div popover id="locations" #panel>
      <form (submit)="$event.preventDefault(); search(q.value)">
        <input #q type="search" [placeholder]="t('Ville, pays…','City, country…','المدينة والبلد…')" [attr.aria-label]="ui.location" autofocus required minlength="2"
          (input)="schedule(q.value)" />
        <button>{{ t('Rechercher','Search','بحث') }}</button>
      </form>
      @switch (results.status()) {
        @case ('loading') { <p>{{ui.loading}}</p> }
        @case ('error') { <p>{{ui.missing}}</p> }
        @case ('empty') { <p>{{ t('Aucune ville trouvée.','No city found.','لم يتم العثور على مدينة.') }}</p> }
        @case ('idle') { <p>{{ places.saved().length ? t('Favoris','Favorites','المفضلة') : t('Recherchez une ville ou choisissez un point sur la carte.','Find a city or select a point on the map.','ابحث عن مدينة أو حدد موقعًا على الخريطة.') }}</p> }
      }
      @for (place of results.data() ?? places.saved(); track $index) {
        <button class="result" (click)="places.selected.set(place); panel.hidePopover(); q.value = ''; schedule('')">
          <b>{{ place.city }}</b> {{ place.country }} · {{ place.timezone }}
          <small>{{ place.latitude.toFixed(3) }}°, {{ place.longitude.toFixed(3) }}°</small>
        </button>
      }
      <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo / GeoNames</a>
    </div>`,
  styles: [`
    button,input { font:inherit; border:0; border-radius:10px; background:#182444; color:inherit; cursor:pointer; padding:10px 12px }
    .location-pick { display:flex;align-items:center;gap:8px; background:#111c34; border:1px solid #304164; font-size:14px }
    span {max-width:min(24vw,230px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    svg { width:17px;height:17px;fill:none;stroke:#9abfff;stroke-width:1.7 }
    #locations { position:fixed;margin:0;inset:68px auto auto;inset-inline-start:min(250px,4vw); width:min(360px,100vw - 60px);max-height:72dvh;
      background:#101932;border:1px solid #39486a;border-radius:16px;padding:14px;color:white;box-shadow:0 24px 60px #03061299 }
    form { display:flex;gap:6px;margin-bottom:12px } input { flex:1;min-width:0;background:#070f21;cursor:text }
    .result { width:100%;text-align:start;background:none;font-size:14px;line-height:1.6 } .result:hover {background:#223052}
    small {display:block} p,small,a {color:#acbfde;font-size:12px}
  `]
})
export class LocationPickerComponent {
  readonly ui = inject(LunarisText);
  readonly t = this.ui.t;
  readonly places = inject(LocationService);
  readonly results = new Remote<City[]>();
  private timer?: number;
  schedule(value: string) {
    clearTimeout(this.timer);
    this.results.clear();
    if (value.trim().length >= 2) this.timer = window.setTimeout(() => this.search(value), 350);
  }
  search(value: string) {
    clearTimeout(this.timer);
    void this.results.load(signal => this.places.cities(value,signal,this.ui.locale().slice(0,2)));
  }
  ngOnDestroy() { clearTimeout(this.timer); }
}

import { Component, computed, inject, signal } from '@angular/core';
import { ExpertiseSelectorComponent } from '../../shared/expertise-selector.component';
import { LunarisText } from '../../core/lunaris-text';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LocationService, validPlace } from '../../core/location.service';
import { PreferencesService } from '../../core/preferences.service';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { SolarCalculationsService } from '../../core/luminaries.service';
import { prayerMethods } from '../../models/platform';
import { IntegrationsComponent } from './integrations.component';

@Component({
  imports: [FormsModule, RouterLink, IntegrationsComponent, ExpertiseSelectorComponent],
  template: `
    <main class="module stack">
      <div><p class="kicker">{{t('Mon espace','My space','مساحتي')}} · {{ time.format(time.now(),'date') }}</p>
        <h1>{{t('Réglages et intégrations','Settings & integrations','الإعدادات والتكاملات')}}</h1>
        <p role="status">{{ prefs.persisted() ? t('Réglages enregistrés sur cet appareil.','Settings saved on this device.','تم حفظ الإعدادات على الجهاز.') : t('Réglages temporaires.','Temporary settings.','إعدادات مؤقتة.') }}</p>
      </div>
      @let p = prefs.value();
      @let site = places.selected();
      <div class="split">
        <section class="panel stack">
          <h2 id="site">{{ui.location}}</h2>
          <p>{{t('Choisissez une ville en haut ou précisez les coordonnées et le fuseau.','Choose a city above or enter the coordinates and time zone.','اختر مدينة في الأعلى أو أدخل الإحداثيات والمنطقة الزمنية.')}}</p>
          <form ngNativeValidate class="stack" (ngSubmit)="apply(name.value,country.value,lat.valueAsNumber,lon.valueAsNumber,height.value,zone.value)">
            <div class="fields">
              <label>{{t('Lieu','Place','الموقع')}}<input #name [value]="site.city" required maxlength="100"/></label>
              <label>{{t('Pays','Country','البلد')}}<input #country [value]="site.country" maxlength="100"/></label>
              <label>{{t('Latitude (° nord)','Latitude (° north)','خط العرض (° شمالًا)')}}<input #lat type="number" required step="any" min="-90" max="90" [value]="site.latitude"/></label>
              <label>{{t('Longitude (° est)','Longitude (° east)','خط الطول (° شرقًا)')}}<input #lon type="number" required step="any" min="-180" max="180" [value]="site.longitude"/></label>
              <label>{{t('Altitude en mètres','Elevation in metres','الارتفاع بالمتر')}}<input #height type="number" min="-500" max="10000" step="any" [value]="site.elevation ?? ''" [placeholder]="ui.missing"/></label>
              <label>{{t('Fuseau IANA','IANA time zone','المنطقة الزمنية IANA')}}<input #zone [value]="site.timezone" required placeholder="Europe/Paris"/></label>
            </div>
            <div class="row"><button class="primary">{{t('Appliquer le site','Apply location','تطبيق الموقع')}}</button>
              <button type="button" (click)="places.bookmark()">{{t('Mémoriser ','Save ','حفظ ')}}{{ site.city }}</button>
            </div>
            <small role="status">{{ feedback() }}</small>
          </form>
          @if (places.saved().length) {
            <div class="row rule">
              @for (place of places.saved();track $index) {
                <div class="row"><button (click)="places.selected.set(place);feedback.set('')">{{ place.city }}</button>
                <button [attr.aria-label]="t('Retirer ','Remove ','إزالة ')+place.city" (click)="remove($index)">×</button></div>
              }
            </div>
          }
        </section>
        <section class="panel stack">
          <h2 id="display">{{t('Affichage et observation','Display & observing','العرض والرصد')}}</h2>
          <label>{{t('Langue et formats régionaux','Language and region','اللغة والتنسيقات')}}
            <select [ngModel]="p.locale" (ngModelChange)="prefs.patch({locale:$event})">
              <option value="fr-FR">Français</option><option value="en-GB">English</option><option value="ar-TN">العربية</option>
            </select>
          </label>
          <label>{{t('Apparence','Appearance','المظهر')}}
            <select [ngModel]="p.appearance" (ngModelChange)="prefs.patch({appearance:$event})">
              <option value="night">{{t('Nuit','Night','ليلي')}}</option>
              <option value="contrast">{{t('Contraste élevé','High contrast','تباين عالٍ')}}</option>
            </select>
          </label>
          <app-expertise-selector id="level"/>
          <small>{{t('Le niveau ne modifie aucun calcul. Certains outils et cours historiques restent en français.','Detail level only changes presentation. Some older tools and courses are in French.','مستوى التفاصيل لا يغيّر الحسابات. بعض الأدوات والدروس القديمة بالفرنسية.')}}</small>
          <label>{{t('Distances','Distance units','وحدات المسافة')}}
            <select [ngModel]="p.units" (ngModelChange)="prefs.patch({units:$event})">
              <option value="km">{{t('Kilomètres','Kilometres','كيلومتر')}}</option><option value="mi">{{t('Miles','Miles','ميل')}}</option>
            </select>
          </label>
          <label>{{t('Hauteur minimale de la cible','Minimum target altitude','أدنى ارتفاع للهدف')}} · {{ p.minAltitude }}°
            <input #alt type="range" [value]="p.minAltitude" min="0" max="80" (input)="prefs.patch({minAltitude:+alt.value})"/>
          </label>
          <label>{{t('Soleil sous l’horizon','Sun below horizon','الشمس تحت الأفق')}}
            <select [ngModel]="p.darkness" (ngModelChange)="prefs.patch({darkness:$event})">
              <option [ngValue]="-6">{{t('Fin du crépuscule civil','End of civil twilight','نهاية الشفق المدني')}} (−6°)</option>
              <option [ngValue]="-12">{{t('Nautique (−12°)','Nautical (−12°)','بحري (−١٢°)')}}</option><option [ngValue]="-18">{{t('Astronomique (−18°)','Astronomical (−18°)','فلكي (−١٨°)')}}</option>
            </select>
          </label>
          <div class="row between"><a routerLink="/photo">{{t('Mon matériel →','My gear →','معدات الرصد ←')}}</a><a routerLink="/alertes">{{t('Mes alertes →','My alerts →','تنبيهاتي ←')}}</a></div>
        </section>
      </div>
      <section class="panel stack">
        <div><h2>{{t('Horaires de prière','Prayer times','أوقات الصلاة')}}</h2><p>{{t('Angles sous l’horizon','Angles below horizon','زوايا انخفاض الشمس')}} · Fajr {{ angles().fajr }}° · Isha {{ angles().isha }}°</p></div>
        <div class="grid">
          <label>{{t('Méthode','Method','الطريقة')}}
            <select [ngModel]="p.method" (ngModelChange)="prefs.patch({method:$event})">
              @for (method of methods;track method.id) {<option [value]="method.id">{{ t(method.name,method.id==='mwl'?'Muslim World League':method.id==='egypt'?'Egyptian Authority':method.name,method.id==='karachi'?'كراتشي':method.id==='mwl'?'رابطة العالم الإسلامي':method.id==='egypt'?'الهيئة المصرية':method.name) }}</option>}
              <option value="custom">{{t('Angles personnalisés','Custom angles','زوايا مخصصة')}}</option>
            </select>
          </label>
          <label>{{t('Asr · ombre en plus de celle à midi','Asr · shadow beyond noon length','العصر · طول الظل الزائد عن ظل الزوال')}}
            <select [ngModel]="p.shadow" (ngModelChange)="prefs.patch({shadow:$event})">
              <option [ngValue]="1">{{t('Une longueur','One length','طول واحد')}}</option><option [ngValue]="2">{{t('Deux longueurs (hanafite)','Two lengths (Hanafi)','طولان (حنفي)')}}</option>
            </select>
          </label>
          <label>{{t('Limite aux hautes latitudes','High latitude rule','خطوط العرض العليا')}}
            <select [ngModel]="p.polar" (ngModelChange)="prefs.patch({polar:$event})">
              <option value="none">{{t('Sans ajustement','No adjustment','دون تعديل')}}</option><option value="half">{{t('Moitié de la nuit','Half the night','نصف الليل')}}</option>
              <option value="seventh">{{t('Septième de la nuit','One seventh of the night','سُبع الليل')}}</option><option value="angle">{{t('Fraction liée à l’angle','Angle-based fraction','نسبة حسب الزاوية')}}</option>
            </select>
          </label>
        </div>
        @if (p.method === 'custom') {
          <div class="fields">
            @for (key of keys;track key) {
              <label>{{ key === 'fajr' ? 'Fajr' : 'Isha' }} · {{ p[key] }}°
                <input #angle type="range" min="1" max="30" step="0.1" [value]="p[key]" (input)="setAngle(key,+angle.value)"/>
              </label>
            }
          </div>
        }
        @let times = solar.prayers();
        <div class="row rule between mono">
          <span>Fajr {{ time.format(times.fajr.time) }}{{ times.fajr.adjusted?' *':'' }}</span>
          <span>Dhuhr {{ time.format(times.dhuhr) }}</span><span>Asr {{ time.format(times.asr) }}</span>
          <span>Maghrib {{ time.format(times.maghrib) }}</span>
          <span>Isha {{ time.format(times.isha.time) }}{{ times.isha.adjusted?' *':'' }}</span>
        </div>
        <small>{{t('* Horaire ajusté avec la durée de la nuit. Un tiret indique qu’aucun horaire n’a pu être établi. Aucun décalage de calendrier local n’est appliqué.','* Adjusted using the night length. A dash means no time was available. No local calendar offset is applied.','* وقت معدّل حسب مدة الليل. الشرطة تعني عدم توفر الوقت. لا يطبق فرق التقويم المحلي.')}}</small>
      </section>
      <app-integrations/>
    </main>`,
  styles: [`.fields {display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))}
    label,input,select {min-width:0;width:100%} section {align-content:start}`]
})
export class SettingsComponent {
  readonly ui=inject(LunarisText);
  readonly t=this.ui.t;
  readonly prefs = inject(PreferencesService);
  readonly places = inject(LocationService);
  readonly time = inject(AstronomicalTimeService);
  readonly solar = inject(SolarCalculationsService);
  readonly feedback = signal('');
  readonly methods = Object.entries(prayerMethods).map(([id, method]) => ({id, name:method.name}));
  readonly keys = ['fajr','isha'] as const;
  readonly angles = computed(() => {
    const p = this.prefs.value();
    return p.method === 'custom' ? p : prayerMethods[p.method];
  });

  setAngle(key: 'fajr' | 'isha', angle: number) { this.prefs.patch({[key]:angle}); }
  remove(index: number) { this.places.saved.update(old => old.filter((_, i) => i !== index)); }
  apply(city: string, country: string, latitude: number, longitude: number, height: string, timezone: string) {
    const place = {city:city.trim(), country:country.trim(), latitude, longitude, timezone:timezone.trim(),
      elevation:height ? Number(height) : undefined};
    if (!place.city || !validPlace(place)) {
      this.feedback.set(this.t('Vérifiez les coordonnées et le fuseau horaire IANA.','Check coordinates and IANA time zone.','تحقق من الإحداثيات والمنطقة الزمنية.'));
      return;
    }
    this.places.selected.set(place);
    this.feedback.set(this.ui.location+' · ' + place.city + ' · ' + place.timezone);
  }
}

import { computed, inject, Injectable, linkedSignal, signal } from '@angular/core';
import { Temporal } from '@js-temporal/polyfill';
import { AstronomicalTimeService } from '../../core/astronomical-time.service';
import { dayMs } from '../../core/config';
import { LunarisText } from '../../core/lunaris-text';
import { Evening, evening, eveningsAfter, newMoon, opportunity } from './crescent';
import { Model, models, Rating, viewingMethod, zone } from './visibility-models';

@Injectable({providedIn:'root'})
export class CrescentVisibilityService {
  readonly ui = inject(LunarisText);
  readonly time = inject(AstronomicalTimeService);
  readonly site = this.time.place;
  readonly models = models;
  readonly model = computed(() => this.ui.prefs.value().crescentModel);
  readonly level = computed(() => this.ui.prefs.value().expertise);
  readonly zone = zone;
  private readonly manual = signal<string | null>(null);
  // Recompute ephemerides only when the local day or the site changes.
  private readonly candidates = computed(() => {
    const place = this.site();
    const start = Temporal.PlainDate.from(this.time.date()).toZonedDateTime(place.timezone).epochMilliseconds;
    const previous = newMoon(start,-1);
    let next = newMoon(start);
    const rows = previous != null && start-previous < 3*dayMs ? eveningsAfter(previous,place) : [];
    for (let i=0; i<3 && next != null; i++) {
      rows.push(...eveningsAfter(next,place));
      next = newMoon(next+dayMs);
    }
    return rows;
  });
  readonly upcoming = computed(() => {
    const now = this.time.minute(), model = this.model();
    return this.candidates().filter(e => e.best && e.best.time >= now && opportunity(e,model));
  });
  readonly next = computed(() => this.upcoming()[0] ?? null);
  readonly date = computed(() => this.manual() ?? this.next()?.date ?? this.time.date());
  readonly forecast = computed(() => evening(this.date(),this.site()));
  // A single cursor survives route changes. A different site or evening gets
  // its own ephemeris. Local noon is only a clock origin on days without sunset.
  private initialTime(){
    const e=this.forecast();
    return e.best?.time ?? e.sunset ?? Temporal.PlainDate.from(e.date)
      .toZonedDateTime({timeZone:this.site().timezone,plainTime:'12:00'}).epochMilliseconds;
  }
  readonly simulationTime=linkedSignal(()=>this.initialTime());
  prepareSimulation(){
    this.setDate(this.date());
    this.simulationTime.set(this.initialTime());
  }
  readonly result = computed(() => this.forecast().results[this.model()]);
  readonly divergent = computed(() => {
    const results = this.forecast().results;
    const methods=models.filter(m=>m!=='Istanbul').map(m=>viewingMethod(results[m].rating)).filter(v=>v!==null);
    const threshold=viewingMethod(results.Istanbul.rating);
    return new Set(methods).size>1||threshold!==null&&methods.some(m=>(m==='below')!==(threshold==='below'));
  });
  setDate(date: string) {
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || date < '1900-01-01' || date > '2100-12-31') return;
    try { this.manual.set(Temporal.PlainDate.from(date).toString()); } catch { return; }
  }
  shift(days: number) { this.setDate(Temporal.PlainDate.from(this.date()).add({days}).toString()); }
  followNext() { this.manual.set(null); }
  select(model: string) {
    if (!models.includes(model as Model)) return;
    // Keep the same evening when comparing models, even when it was suggested.
    this.setDate(this.date());
    this.ui.prefs.patch({crescentModel:model as Model});
  }
  rating(value: Rating) {
    const t = this.ui.t;
    switch (value) {
      case 'excellent': return t('Très favorable','Very favorable','ملائم جدًا');
      case 'good': return t('Favorable','Favorable','ملائم');
      case 'possible': return t('Possible','Possible','ممكن');
      case 'hard': return t('Difficile','Difficult','صعب');
      case 'poor': return t('Très difficile','Very difficult','صعب جدًا');
      case 'impossible': return t('Impossible selon ce modèle','Impossible under this model','غير ممكن وفق هذا النموذج');
      case 'unknown': return t('Données insuffisantes','Insufficient data','المعطيات غير كافية');
    }
  }
  readonly reason = computed(() => this.reasonFor(this.forecast(),this.model()));
  reasonFor(e:Evening,model:Model) {
    const t = this.ui.t;
    switch (e.reason) {
      case 'outside': return t('Hors des 72 premières heures après la nouvelle lune. Choisissez le prochain Hilal.',
        'Outside the first 72 hours after new moon. Choose the next Hilal.','خارج أول ٧٢ ساعة بعد الاقتران. اختر الهلال القادم.');
      case 'before': return t('Le Soleil se couche avant la prochaine conjonction.','Sunset precedes the next conjunction.','تغرب الشمس قبل الاقتران القادم.');
      case 'noSun': return t('Pas de coucher du Soleil à cette date.','No sunset on this date.','لا تغرب الشمس في هذا اليوم.');
      case 'noMoon': return t('Aucune fenêtre complète entre les couchers.','No complete observing window between settings.','لا توجد فترة رصد مكتملة بين الغروبين.');
      case 'set': return t('La Lune est déjà couchée.','The Moon has already set.','غرب القمر قبل الشمس.');
      case 'missing': return this.ui.missing;
      default: return e.results[model].rating === 'unknown' ? t('Hors du domaine du modèle.','Outside the model domain.','خارج نطاق النموذج.') : '';
    }
  }
  explanation(model: Model,e=this.forecast()) {
    const result = e.results[model];
    const t = this.ui.t;
    if (!e.best && (!e.dusk || e.reason !== 'noMoon')) return this.reasonFor(e,model);
    if (result.rating === 'unknown') return model==='SAAO'&&e.dusk&&e.dusk.daz>21?this.ui.label('Outside the model domain.'):this.reasonFor(e,model)||this.ui.missing;
    if (model === 'Istanbul') return result.rating === 'possible' ?
      t('Les deux seuils locaux sont atteints.','Both local thresholds met.','تحقق الشرطان محليًا.') :
      t('Au moins un seuil manque.','At least one threshold missed.','لم يتحقق أحد الشرطين على الأقل.');
    if (model === 'Yallop' && result.code === 'B') return t('À l’œil nu sous un ciel idéal.','Unaided under ideal skies.','بالعين المجردة في ظروف مثالية.');
    switch (result.rating) {
      case 'excellent': case 'good': return t('Visible à l’œil nu par ciel clair.','Unaided sighting likely in clear skies.','تُرجح الرؤية بالعين المجردة في سماء صافية.');
      case 'possible': return t('Une aide optique peut faciliter le repérage.','Optics may help locate it.','قد تساعد أداة بصرية في تحديد الموقع.');
      case 'hard': return t('Aide optique probablement nécessaire.','Optical aid likely needed.','تحتاج الرؤية غالبًا إلى أداة بصرية.');
      case 'poor': return t('Sous le seuil habituel du télescope.','Below typical telescope detection.','دون الحد المعتاد للرؤية بالمنظار.');
      case 'impossible': return t('Sous la limite du modèle, même avec instrument.','Below the model limit even with optics.','دون حد النموذج حتى بأداة بصرية.');
    }
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { JournalService } from '../community/journal.service';
import { CrescentObservationService, Report, verification } from './crescent-observation.service';
import { CrescentVisibilityService } from './crescent-visibility.service';

@Component({
  selector:'app-crescent-history',imports:[RouterLink],providers:[JournalService,CrescentObservationService],
  template:`
    <div class="stack">
      @let p=h.site();
      <div class="row between">
        <p>{{obs.scope}}</p>
        <a routerLink="/hilal/historique" fragment="gallery">{{t('Galerie','Gallery','المعرض')}}</a>
        <a routerLink="/hilal/historique" fragment="reports">{{t('Tous les rapports','All reports','كل التقارير')}}</a>
      </div>
      <details class="panel" id="contribute" [open]="fragment()==='contribute'">
        <summary>{{t('Consigner une observation','Log an observation','تسجيل رصد')}}</summary>
        <form #form class="stack" (submit)="$event.preventDefault();save(form)">
          <div class="grid">
            <label>{{t('Date et heure locales','Local date and time','التاريخ والوقت المحليان')}} · {{p.timezone}}
              <input name="at" type="datetime-local" [value]="initial()" [max]="h.time.input(h.time.minute())" required>
            </label>
            <label>{{t('Ville ou site','City or site','المدينة أو الموقع')}}<input name="city" [value]="p.city" required maxlength="100"></label>
            <label>{{t('Pays','Country','البلد')}}<input name="country" [value]="p.country==='—'?'':p.country" required maxlength="100"></label>
            <label>{{t('Résultat','Outcome','النتيجة')}}
              <select name="outcome" required><option value="">—</option>
                <option value="seen">{{obs.outcome(true)}}</option><option value="missed">{{obs.outcome(false)}}</option>
              </select>
            </label>
            <label>{{t('Méthode','Method','الطريقة')}}
              <select name="method" required><option value="">—</option>
                @for(method of methods();track method){<option [value]="method">{{method}}</option>}
              </select>
            </label>
            <label>{{t('Météo observée','Observed weather','الطقس المرصود')}}<input name="weather" maxlength="180"></label>
          </div>
          <label>{{t('Commentaire','Comment','تعليق')}}<textarea rows="3" name="note" maxlength="4000"></textarea></label>
          <label>{{t('Photo facultative','Optional photo','صورة اختيارية')}} · JPEG / PNG / WebP · 12 MiB
            <input type="file" name="photo" accept="image/png,image/jpeg,image/webp">
          </label>
          <label class="row"><input name="coords" type="checkbox">
            {{t('Joindre les coordonnées du site sélectionné','Include selected site coordinates','إدراج إحداثيات الموقع المحدد')}} ·
            <bdi>{{ui.angle(p.latitude,4)}} / {{ui.angle(p.longitude,4)}}</bdi>
          </label>
          <button class="primary" [disabled]="obs.journal.busy()">{{t('Enregistrer sur cet appareil','Save on this device','حفظ على الجهاز')}}</button>
        </form>
      </details>
      <div role="status">
        @if(message()){<p>{{message()}}</p>}
        @if(obs.journal.localOnly()){<p class="warm">{{t('Stockage indisponible. Les nouvelles entrées sont temporaires.','Storage unavailable. New entries are temporary.','التخزين غير متاح. الإدخالات الجديدة مؤقتة.')}}</p>}
        @if(obs.feed.status()==='error'){<p>{{ui.missing}}</p>}
      </div>
      <div class="row between" id="reports">
        <h2 id="gallery">{{gallery()?t('Photographies','Photos','الصور'):t('Historique des observations','Observation history','سجل الرصد')}}</h2>
        <label>{{t('Vérification','Verification','التحقق')}}
          <select #status (change)="filter.set(status.value)">
            <option value="">{{t('Tous les statuts','All statuses','كل الحالات')}}</option>
            @for(state of states;track state){<option [value]="state">{{obs.status(state)}}</option>}
          </select>
        </label>
      </div>
      <div class="grid">
        @for(row of visible(); track row.id){
          @let data=row.hilal;
          <article class="panel">
            @if(obs.photo(row);as photo){<a [href]="photo" target="_blank" rel="noopener"><img [src]="photo" [alt]="row.city+' · '+stamp(row)"></a>}
            <h3>{{row.city}} · {{data.country}}</h3>
            <p>{{stamp(row)}} · <bdi>{{row.timezone}}</bdi></p>
            <div class="row"><b>{{obs.outcome(data.seen)}}</b><span class="tag">{{obs.status(data.status)}}</span></div>
            <p>{{data.method}} · {{data.weather||ui.missing}}</p>
            @if(data.coordinates;as xy){<small>{{ui.angle(xy[0],4)}} / {{ui.angle(xy[1],4)}}</small>}
            <p class="note" dir="auto">{{row.note}}</p>
          </article>
        } @empty {
          <p>{{obs.journal.busy()||obs.feed.status()==='loading'?ui.loading:t('Aucun rapport disponible pour cette sélection.','No reports available for this selection.','لا توجد تقارير لهذا الاختيار.')}}</p>
        }
      </div>
    </div>`,
  styles:[`form{margin-top:18px}img{width:100%;max-height:300px;object-fit:contain;background:#070e20;border-radius:12px}
    .note{white-space:pre-wrap}.row p,h2{margin:0}summary{font-weight:600}`]
})
export class CrescentHistoryComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly obs=inject(CrescentObservationService);
  readonly fragment=toSignal(inject(ActivatedRoute).fragment);
  readonly gallery=computed(()=>this.fragment()==='gallery');
  readonly states=verification;
  readonly filter=signal('');
  readonly message=signal('');
  readonly initial=computed(()=>this.h.time.input(Date.now()));
  readonly methods=computed(()=>this.t('Œil nu|Jumelles|Télescope|Photographie|Autre',
    'Unaided|Binoculars|Telescope|Photography|Other','العين المجردة|منظار ثنائي|تلسكوب|تصوير|أخرى').split('|'));
  readonly visible=computed(()=>this.obs.reports().filter(row=>(!this.gallery()||row.photo)&&(!this.filter()||row.hilal.status===this.filter())));
  stamp(row:Report){
    return new Date(row.hilal.instant).toLocaleString(this.ui.locale(),{timeZone:row.timezone,dateStyle:'medium',timeStyle:'short'});
  }
  async save(form:HTMLFormElement){
    const data=new FormData(form), get=(key:string)=>String(data.get(key)??'').trim();
    const p=this.h.site(),localTime=get('at'),city=get('city'),country=get('country');
    let instant:number;
    try{ instant=this.h.time.parse(localTime); }
    catch{this.message.set(this.t('Heure locale ambiguë ou invalide.','Invalid or ambiguous local time.','وقت محلي غير صالح أو ملتبس.'));return;}
    if(instant>Date.now()||!city||!country){this.message.set(this.t('Précisez un lieu et une date passée.','Enter a site and a past date.','أدخل موقعًا وتاريخًا ماضيًا.'));return;}
    const photo=data.get('photo'), seen=get('outcome')==='seen';
    const ok=await this.obs.journal.add({
      subject:'Hilal · '+this.obs.outcome(seen),city,timezone:p.timezone,localTime,note:get('note'),draft:false,
      hilal:{instant,country,seen,weather:get('weather'),method:get('method'),status:'pending',
        coordinates:data.has('coords')?[p.latitude,p.longitude]:undefined}
    },photo instanceof File && photo.size?photo:undefined);
    if(ok){
      form.reset();
      for(const [key,value] of Object.entries({at:this.h.time.input(Date.now()),city:p.city,country:p.country==='—'?'':p.country})){
        const input=form.elements.namedItem(key);
        if(input instanceof HTMLInputElement)input.value=value;
      }
      this.filter.set('');
    }
    this.message.set(ok?this.t('Observation consignée, en attente de vérification.','Report saved, awaiting verification.','تم تسجيل الرصد وهو قيد المراجعة.'):
      this.t('Enregistrement impossible. Vérifiez la photo.','Could not save. Check the image.','تعذر الحفظ. تحقق من الصورة.'));
  }
}

import { Component, inject } from '@angular/core';
import { CrescentVisibilityService } from './crescent-visibility.service';
import { references } from './visibility-models';

@Component({
  selector:'app-hilal-comparison',
  template:`
    @let e = h.forecast();
    @let b = e.best;
    @let s = e.dusk;
    @let expert = h.level()==='expert';
    <section class="stack">
      <div>
        <h2>{{t('Comparaison scientifique','Scientific comparison','مقارنة علمية')}}</h2>
        @if(h.divergent()){
          <p class="warm">{{t('Les modèles divergent sur les conditions de visibilité.','Models disagree on visibility conditions.','تختلف النماذج في تقدير ظروف الرؤية.')}}</p>
        }
        <p>{{t('Les méthodes diffèrent par le moment du calcul, le point de vue et les seuils retenus. Elles supposent un horizon dégagé. Brume, relief et expérience de l’observateur peuvent modifier le résultat.',
          'Methods use different times, perspectives and thresholds. They assume an open horizon. Haze, terrain and observer experience can change the outcome.',
          'تختلف طرق الحساب في التوقيت والمرجع والحدود المعتمدة وتفترض أفقًا مكشوفًا. قد يتغير الرصد بفعل الضباب والتضاريس وخبرة الراصد.')}}</p>
      </div>
      <div class="cards">
        @for(model of h.models;track model){
          @let result=e.results[model];
          @let atBest=model==='Yallop'||model==='Odeh';
          <article class="panel" [class.selected]="h.model()===model">
            <div class="row between">
              <h3>{{model}} {{model==='Istanbul'?'1978':''}}</h3>
              <button [attr.aria-pressed]="h.model()===model" (click)="h.select(model)">{{h.model()===model?t('Actif','Selected','محدد'):t('Choisir','Select','اختيار')}}</button>
            </div>
            <h2>{{h.rating(result.rating)}} @if(result.code){ · {{result.code}} }</h2>
            <p>{{h.explanation(model)}}</p>
            <small>{{atBest?t('Instant conseillé','Suggested time','الوقت المقترح'):ui.sunset}} · {{h.time.format(atBest?b?.time:e.sunset,'stamp')}}</small>
            <details [open]="expert">
              <summary>{{t('Paramètres et seuils','Inputs and thresholds','المعطيات والحدود')}}</summary>
              @if(atBest){
                <p>{{t('Coucher du Soleil + 4/9 du délai entre les couchers. Angles sans réfraction.','Sunset + 4/9 of the setting interval. Airless angles.','وقت الغروب مضافًا إليه ٤/٩ من المكث. زوايا دون انكسار.')}}</p>
                <code dir="ltr">P(W) = −6.3226 W + 0.7319 W² − 0.1018 W³</code>
              }
              @switch(model){
                @case('Yallop'){
                  <p>{{t('Écart de hauteur géocentrique. Largeur calculée avec le demi-diamètre topocentrique et l’élongation géocentrique.','Geocentric altitude difference. Width uses topocentric semidiameter and geocentric elongation.','فرق الارتفاع من مركز الأرض. يُحسب السُمك من نصف القطر الظاهري المحلي والاستطالة من مركز الأرض.')}}</p>
                  <code dir="ltr">ARCV = {{ui.angle(b?.geoArc,3)}} · W′ = {{ui.number(b?.yallopWidth,4,'′')}}<br>
                    q = (ARCV − 11.8371 − P(W′)) / 10 = {{ui.number(result.score,4)}}<br>
                    A &gt; 0.216 · B &gt; −0.014 · C &gt; −0.160 · D &gt; −0.232 · E &gt; −0.293 · F ≤ −0.293</code>
                  <p>{{t('De A à F, première limite satisfaite. A et B à l’œil nu, C avec aide éventuelle, D avec instrument, E et F sous les seuils de détection.',
                    'First matching limit from A to F. A and B unaided, C may need optics, D requires optics, E and F below detection limits.',
                    'أول شرط متحقق من A إلى F. الفئتان A وB بالعين، وC قد تتطلب أداة، وD بأداة، وE وF دون حدود الرؤية.')}}</p>
                }
                @case('Odeh'){
                  <p>{{t('Écart de hauteur et largeur topocentriques.','Topocentric altitude difference and width.','فرق الارتفاع والسُمك من موقع الراصد.')}}</p>
                  <code dir="ltr">ARCV = {{ui.angle(b?.airlessArc,3)}} · W = {{ui.number(b?.width,4,'′')}}<br>
                    V = ARCV − 7.1651 − P(W) = {{ui.number(result.score,4)}}<br>
                    A ≥ 5.65 · B ≥ 2 · C ≥ −0.96 · D &lt; −0.96</code>
                  <p>{{t('Première limite satisfaite. A à l’œil nu, B avec aide éventuelle, C avec instrument, D sous le seuil.',
                    'First matching limit. A unaided, B may need optics, C optics only, D below threshold.',
                    'أول شرط متحقق. A بالعين وB قد تحتاج أداة وC بأداة فقط وD دون الحد.')}}</p>
                }
                @case('SAAO'){
                  <p>{{t('Hauteur apparente du bord inférieur avec réfraction. Seuils interpolés selon l’écart d’azimut entre 0° et 21°. En dessous du premier, détection exclue. Entre les deux, aide optique. Au-dessus, œil nu envisageable.',
                    'Apparent lower limb with refraction. Thresholds interpolated for azimuth gaps of 0°–21°. Below the first, no detection. Between them, optical aid. Above, unaided sighting feasible.',
                    'ارتفاع الحافة السفلى مع الانكسار. تُستوفى الحدود لفرق السمت بين ٠ و٢١ درجة. دون الأول تتعذر الرؤية وبينهما يلزم منظار وفوقهما قد تكفي العين.')}}</p>
                  <code dir="ltr">|DAZ| = {{ui.angle(s?.daz,3)}} · DALT = {{ui.angle(s?.lowerLimb,3)}}<br>DALT₁ = {{ui.angle(result.limits?.[0],3)}} · DALT₂ = {{ui.angle(result.limits?.[1],3)}}</code>
                }
                @case('Istanbul'){
                  <p>{{t('Application locale après la conjonction. Convention utilisée ici, élongation géocentrique et hauteur apparente du centre lunaire au site. Les deux seuils sont nécessaires. Aucune décision calendaire mondiale.',
                    'Local application after conjunction. We use geocentric elongation and apparent topocentric altitude of the lunar centre. Both thresholds must be met. No global calendar decision.',
                    'تطبيق محلي بعد الاقتران باستطالة من مركز الأرض وارتفاع ظاهري لمركز القمر من موقع الرصد. يلزم الشرطان معًا ولا يحدد ذلك تقويمًا عالميًا.')}}</p>
                  <code dir="ltr">ARCL ≥ 8° · {{ui.angle(s?.geoElongation,3)}}<br>h ≥ 5° · {{ui.angle(s?.altitude,3)}}</code>
                }
              }
            </details>
            <a [href]="references[model]" target="_blank" rel="noopener">{{t('Référence','Source','المرجع')}} · {{model}} ↗</a>
          </article>
        }
      </div>
    </section>`,
  styles:[`
    .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(360px,100%),1fr));gap:16px}
    .selected{border-color:#79dcff77}.row,h2,details{margin-bottom:12px}h3{margin:0}
    details{font-size:14px;margin-top:10px}summary{padding-block:8px;color:#c1d7ff}
    code{display:block;overflow-wrap:anywhere;color:#a1eddc;font-size:13px;margin-block:9px}
    a{font-size:13px}
  `]
})
export class ComparisonComponent {
  readonly h=inject(CrescentVisibilityService);
  readonly ui=this.h.ui;
  readonly t=this.ui.t;
  readonly references=references;
}

import { Component, inject } from '@angular/core';
import { LunarisText } from '../core/lunaris-text';
import { Preferences } from '../models/platform';

@Component({
  selector: 'app-expertise-selector',
  template: `<label>{{ t('Niveau de détail','Detail level','مستوى التفاصيل') }}
    <select #level [value]="ui.prefs.value().expertise" (change)="select(level.value)">
      <option value="beginner">{{ t('Débutant','Beginner','مبتدئ') }}</option>
      <option value="intermediate">{{ t('Intermédiaire','Intermediate','متوسط') }}</option>
      <option value="expert">{{ t('Expert','Expert','خبير') }}</option>
    </select>
  </label>`
})
export class ExpertiseSelectorComponent {
  readonly ui = inject(LunarisText);
  readonly t = this.ui.t;
  select(value: string) { this.ui.prefs.patch({expertise: value as Preferences['expertise']}); }
}

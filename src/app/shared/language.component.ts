import { Component, inject } from '@angular/core';
import { LunarisText } from '../core/lunaris-text';
import { languages, Locale } from '../core/locales';

@Component({
  selector:'app-language',
  template:`
    <label [title]="ui.label('Language')">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3Q3 12 12 21Q21 12 12 3"/></svg>
      <bdi>{{ui.locale().slice(0,2).toUpperCase()}}</bdi>
      <svg class="arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>
      <select #select [value]="ui.locale()" [attr.aria-label]="ui.label('Language')" (change)="set(select.value)">
        @for(language of languages;track language[0]){
          <option [value]="language[0]" [attr.lang]="language[0]" dir="auto" [selected]="ui.locale()===language[0]">{{language[1]}}</option>
        }
      </select>
    </label>`,
  styles:[`
    :host{display:block;flex:none}
    label{display:flex;position:relative;align-items:center;gap:6px;border:1px solid #47628f;background:#101c34;color:#deedff;padding:0 10px;height:39px;border-radius:11px;font-size:12px;font-weight:600}
    label:focus-within{outline:2px solid #87b7ff}select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font:inherit;font-size:16px;color-scheme:dark}
    svg{width:18px;height:18px;fill:none;stroke:#99dcf8;stroke-width:1.6}.arrow{width:12px}
    @media(max-width:480px){label{padding:0 5px;gap:3px}.arrow{width:10px}svg{width:15px}}
  `]
})
export class LanguageComponent {
  readonly ui=inject(LunarisText);
  readonly languages=languages;
  set(code:string){if(languages.some(([id])=>id===code))this.ui.prefs.patch({locale:code as Locale});}
}

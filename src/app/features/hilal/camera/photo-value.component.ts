import { Component, input, output } from '@angular/core';

@Component({
  selector:'app-photo-value',
  template:`<label>{{label()}}<input #field type="number" dir="ltr" required
    [min]="min()" [max]="max()" [step]="step()" [value]="value()" (change)="change(field)"></label>`,
  styles:[':host,label{min-width:0;display:grid;gap:5px}label{font-size:.8rem;color:#b5cbe1}input{width:100%;min-width:0;padding:.62rem}']
})
export class PhotoValueComponent{
  readonly label=input.required<string>();readonly value=input.required<number>();
  readonly min=input(0);readonly max=input(100000);readonly step=input<number|string>('any');
  readonly edit=output<number>();
  change(field:HTMLInputElement){
    if(field.reportValidity())this.edit.emit(field.valueAsNumber);
    else field.value=String(this.value());
  }
}

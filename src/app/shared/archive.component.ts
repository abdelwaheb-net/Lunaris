import { Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DocumentInput, Workspace } from '../core/workspace';

@Component({
  selector:'app-archive',imports:[RouterLink],
  template:`
    <div class="row">
      @if(store.active();as p){
        <button [disabled]="busy()" (click)="write()">{{ busy()?'Archivage…':'Archiver dans '+p.name }}</button>
        <a routerLink="/projets">Changer de projet →</a>
      } @else {
        <label>Nouveau projet<input #name maxlength="100"></label>
        <button [disabled]="busy()" (click)="create(name.value)">Créer et archiver</button>
      }
      <small role="status">{{ message() }}</small>
    </div>`
})
export class ArchiveComponent {
  readonly store=inject(Workspace);
  readonly capture=input.required<()=>DocumentInput>();
  readonly busy=signal(false);
  readonly message=signal('');
  create(name:string){
    if(this.store.create(name,''))void this.write();
    else this.message.set(this.store.issue()||'Saisissez un nom.');
  }
  async write(){
    this.busy.set(true);
    try{
      const doc=await this.store.append(this.capture()());
      this.message.set('Enregistré localement · '+doc.title);
    }catch(e){this.message.set(e instanceof Error?e.message:'Archivage impossible.');}
    finally{this.busy.set(false);}
  }
}

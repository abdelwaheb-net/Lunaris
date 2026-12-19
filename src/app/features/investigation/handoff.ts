import { Injectable, inject, signal } from '@angular/core';
import { Workspace } from '../../core/workspace';

@Injectable({providedIn:'root'})
export class ReportHandoff{
  private readonly workspace=inject(Workspace);
  private readonly draft=signal<{title:string;body:string;project:string}|null>(null);
  prepare(title:string,lines:string[],project:string){
    this.draft.set({title:title.slice(0,180),body:lines.join('\n').slice(0,6000),project});
  }
  visible(d:{title:string;body:string;project:string}|null){return d&&d.project===this.workspace.active()?.id?d:null;}
  take(){
    const d=this.draft();this.draft.set(null);
    return d&&d.project===this.workspace.active()?.id?d:null;
  }
}

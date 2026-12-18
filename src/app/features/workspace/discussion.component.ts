import { Component, computed, inject, signal } from '@angular/core';
import { Workspace, DocumentInfo } from '../../core/workspace';
import { save, stored, record } from '../../core/remote';

function profile(){
  const raw=stored('profile6');
  return record(raw)&&typeof raw['alias']==='string'&&typeof raw['field']==='string'?
    {alias:raw['alias'],field:raw['field']}:{alias:'',field:''};
}
@Component({
  selector:'app-discussion',
  template:`
    <details class="panel"><summary>Profil scientifique et discussions privées · {{ author().alias||'profil à renseigner' }}</summary>
      <form class="grid" (submit)="$event.preventDefault();update(alias.value,field.value)">
        <label>Pseudonyme<input required maxlength="60" #alias [value]="author().alias"></label>
        <label>Domaine<input maxlength="80" #field [value]="author().field"></label>
        <button>Conserver le profil</button>
      </form>
      <form class="stack" #form (submit)="$event.preventDefault();write(topic.value,text.value,form)">
        <label>Fil de discussion<input #topic maxlength="100" required [value]="thread()" (input)="thread.set(topic.value)"></label>
        <label>Contribution<textarea #text required maxlength="3000"></textarea></label>
        <div class="row"><button class="primary" [disabled]="!author().alias||busy()">Ajouter au projet privé</button>
          <button type="button" (click)="thread.set('')">Tous les fils</button></div>
      </form>
      <small>La signature est déclarative. Pour partager un message, sélectionnez sa ressource dans la liste. Les données du profil figurent dans sa signature.</small>
      <p role="status">{{ info() }}</p>
      <div class="threads">
        @for(m of messages();track m.id){
          <div class="rule"><button (click)="thread.set(subject(m))">{{ subject(m) }}</button>
            <p>{{ m.summary }}</p><small>{{ date(m.created) }} · {{ m.method }} · {{ m.kind==='Contribution'?'origine externe non vérifiée':'saisie locale' }}</small></div>
        } @empty {<p>Aucun message pour ce sujet.</p>}
      </div>
    </details>`,
  styles:[`.threads{max-height:25rem;overflow:auto;padding:4px}.threads p{white-space:pre-wrap}form{margin:14px 0}`]
})
export class DiscussionComponent{
  private readonly workspace=inject(Workspace);
  readonly author=signal(profile());
  readonly thread=signal('');
  readonly info=signal('');
  readonly busy=signal(false);
  private readonly prefix='Discussion · ';
  readonly messages=computed(()=>this.workspace.documents().filter(d=>['Discussion','Contribution'].includes(d.kind)&&
    d.title.startsWith(this.prefix)&&(!this.thread().trim()||this.subject(d)===this.thread().trim())));
  subject(d:DocumentInfo){return d.title.slice(this.prefix.length);}
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  update(alias:string,field:string){
    if(!alias.trim())return;
    this.author.set({alias:alias.trim(),field:field.trim()});
    this.info.set(save('profile6',this.author())?'Profil local enregistré.':'Profil temporaire.');
  }
  async write(subject:string,text:string,form:HTMLFormElement){
    if(this.busy()||!subject.trim()||!text.trim()||!this.author().alias)return;
    this.busy.set(true);
    try{
      const {alias,field}=this.author();
      await this.workspace.append({kind:'Discussion',title:this.prefix+subject.trim(),summary:text.trim(),method:[alias,field].filter(Boolean).join(' · '),
        limits:'Identité déclarée, contenu non validé.',citations:[]});
      form.reset();this.thread.set('');this.info.set('Contribution ajoutée localement.');
    }catch{this.info.set('Écriture impossible. Conservez une copie du message.');}
    finally{this.busy.set(false);}
  }
}

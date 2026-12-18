import { DiscussionComponent } from './discussion.component';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DocumentInfo, Workspace } from '../../core/workspace';
import { exportJson } from '../../core/research-state';
import { Exchange } from './exchange';

@Component({
  imports:[RouterLink,DiscussionComponent],providers:[Exchange],
  template:`
    <main class="module stack">
      <header><p class="kicker">Global Collaboration · stockage local</p><h1>Projets scientifiques</h1>
        <p>Le projet actif reçoit les résultats archivés depuis les laboratoires. La suppression des données du navigateur effacera les copies locales.</p></header>
      <details class="panel" [open]="!store.active()"><summary>Créer un projet</summary>
        <form class="stack" #project (submit)="$event.preventDefault();create(title.value,objective.value,project)">
          <label>Nom<input #title required maxlength="100"></label><label>Objectif<textarea #objective required maxlength="1200"></textarea></label>
          <button class="primary" [disabled]="busy()||exchange.busy()">Créer et activer</button>
        </form>
      </details>
      <small role="status">{{ store.issue()||message() }}</small>
      @if(store.active();as p){
        <div class="row">@for(item of store.projects();track item.id){
          <button [disabled]="busy()||exchange.busy()" [attr.aria-pressed]="p.id===item.id" (click)="choose(item.id)">{{ item.name }}</button>
        }</div>
        <article class="panel stack"><h2>{{ p.name }}</h2><p>{{ p.objective }}</p>
          <div class="row"><a routerLink="/recherche">Rechercher →</a><a routerLink="/donnees">Laboratoire →</a>
            <a routerLink="/pilotage">Campagnes →</a><button (click)="manifest()">Exporter le rapport du projet</button></div>
        </article>
        @for(active of [p];track active.id){<app-discussion/>}
        <div class="split">
          <section class="panel stack">
            <label>Ressources et versions · {{ store.documents().length }}<input type="search" #q [value]="query()" (input)="focusId.set('');query.set(q.value)" placeholder="Titre, catégorie ou contenu"></label>
            @if(focusId()){<button (click)="focusId.set('')">Afficher toutes les ressources</button>}
            <div class="list">
              @for(d of matches();track d.id){
                <article class="rule">
                  <div class="row between"><span class="kicker">{{ d.kind }} · v{{ d.version }} · {{ date(d.created) }}</span>
                    <label class="row"><input type="checkbox" [checked]="exchange.selected().includes(d.id)" (change)="exchange.toggle(d.id)">Inclure</label></div>
                  <h3>{{ d.title }}</h3><p class="body">{{ d.summary }}</p>
                  <details><summary>Méthode, provenance et fichiers</summary><p>{{ d.method }}</p><small>{{ d.limits }}</small>
                    @for(c of d.citations;track $index){<p><a [href]="c.url" target="_blank" rel="noopener noreferrer">{{ c.name }} ↗</a></p>}
                    @for(f of d.attachments;track $index){<p>{{ f.name }} · {{ f.bytes }} octets · SHA-256 {{ f.sha256 }}</p>
                      <button (click)="file(d,$index)">Récupérer le fichier</button>}
                    @if(d.parent){<p>Version source · {{ d.parent }}</p>}
                  </details>
                  <div class="row">
                    @if(d.kind==='Note'){<button (click)="revision.set(d);noteTitle.value=d.title;note.value=d.summary">Réviser</button>}
                    <button (click)="result(d)">Exporter JSON</button>
                  </div>
                </article>
              } @empty {<p>Aucune ressource pour cette recherche.</p>}
            </div>
          </section>
          <aside class="panel stack">
            <h2>{{ revision()?'Nouvelle version · '+revision()?.title:'Carnet de recherche' }}</h2>
            <form #editor class="stack" (submit)="$event.preventDefault();write(noteTitle.value,note.value,link.value,attachment.files?.[0],editor)">
              <label>Titre<input #noteTitle required maxlength="180"></label>
              <label>Note ou annotation<textarea rows="5" #note required maxlength="5000"></textarea></label>
              <div [hidden]="!!revision()">
                <label>Référence HTTPS facultative<input type="url" #link maxlength="1000" [disabled]="!!revision()"></label>
                <label>Jeu de données facultatif<input type="file" #attachment accept=".csv,.fit,.fits,.fts,.json,.png,.jpg,.jpeg,.webp" [disabled]="!!revision()"></label>
              </div>
              <button class="primary" [disabled]="busy()">Conserver dans ce projet</button>
              @if(revision()){<button type="button" (click)="revision.set(null);editor.reset()">Annuler la révision</button>}
            </form>
            <small>Chaque révision ajoute une entrée. Les fichiers sont conservés en tant que données inertes, avec une limite de 40 Mio.</small>
          </aside>
        </div>
        <section class="panel stack">
          <h2>Partage contrôlé · {{ exchange.selected().length }} sélection(s)</h2>
          <p>Le partage inclut le titre, le texte du résumé ou de la note, la méthode, les limites, la date et la version.
            Relisez ces champs avant diffusion. Les pièces jointes restent locales. Jusqu’à 50 entrées.</p>
          <div class="row"><button [disabled]="!exchange.selected().length" (click)="exchange.download()">Exporter la sélection</button>
            <label>Lire un partage JSON<input type="file" #shared accept=".json" [disabled]="exchange.busy()" (change)="exchange.importFile(shared.files?.[0]);shared.value=''"></label></div>
          @if(exchange.server){
            <label>Groupe attribué par le serveur<input #room maxlength="80" [disabled]="exchange.busy()" [value]="exchange.room()" (input)="exchange.change(room.value)"></label>
            @if(exchange.role()){<p>Groupe {{ exchange.room() }} · rôle vérifié lors du dernier accès · {{ exchange.role() }}</p>}
            <div class="row"><button [disabled]="exchange.busy()" (click)="exchange.sync(room.value,false)">Accéder au groupe et recevoir</button>
              <button (click)="exchange.sync(room.value,true)" [disabled]="exchange.busy()||!exchange.selected().length||!exchange.role()||exchange.role()==='reader'">Proposer au groupe</button></div>
          } @else {<small>Collaboration par fichier. Aucun serveur de groupe configuré.</small>}
          <small role="status">{{ exchange.status() }}</small>
          @for(item of exchange.incoming();track $index){
            <article class="rule"><b>{{ item.title }}</b><p class="body">{{ item.summary }}</p><small>{{ item.method }} · {{ item.limits }}</small>
              <button (click)="exchange.keep(item)">Copier comme contribution non vérifiée</button></article>
          }
        </section>
      }
    </main>`,
  styles:[`.list{max-height:42rem;overflow:auto;padding-right:8px}article{overflow-wrap:anywhere}.body{white-space:pre-wrap}summary{cursor:pointer;margin-bottom:12px}`]
})
export class WorkspaceComponent{
  readonly store=inject(Workspace);
  readonly exchange=inject(Exchange);
  readonly message=signal('');
  readonly revision=signal<DocumentInfo|null>(null);
  readonly busy=signal(false);
  readonly query=signal('');
  readonly focusId=signal('');
  readonly matches=computed(()=>this.store.documents().filter(d=>this.focusId()?d.id===this.focusId():[d.title,d.kind,d.summary].join(' ').toLowerCase().includes(this.query().toLowerCase())));
  constructor(){
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(params=>{
      const id=params.get('projet');
      if(id&&this.store.projects().some(p=>p.id===id)&&!this.busy()&&!this.exchange.busy())this.choose(id);
      this.focusId.set(params.get('ressource')??'');
    });
  }
  date(t:number){return new Date(t).toLocaleString('fr-FR');}
  private readonly editor=viewChild<ElementRef<HTMLFormElement>>('editor');
  choose(id:string){this.editor()?.nativeElement.reset();this.store.select(id);this.query.set('');this.focusId.set('');this.exchange.reset();this.revision.set(null);this.message.set('');}
  create(name:string,goal:string,form:HTMLFormElement){if(this.store.create(name,goal)){this.choose(this.store.activeId());form.reset();}}
  async write(title:string,text:string,url:string,file:File|undefined,editor:HTMLFormElement){
    this.busy.set(true);
    try{
      const parent=this.revision();
      if(parent){file=undefined;url='';}
      if(!text.trim())throw new Error('Texte requis.');
      if(file&&(!/\.(csv|fits?|fts|json|png|jpe?g|webp)$/i.test(file.name)||file.size>40*1024*1024||!file.size))throw new Error('Format ou taille refusés.');
      let citations=parent?.citations??[];
      if(url){
        const parsed=new URL(url);
        if(parsed.protocol!=='https:'||parsed.password||parsed.username)throw new Error('URL HTTPS sans identifiants requise.');
        citations=[{name:parsed.hostname,url:parsed.href}];
      }
      await this.store.append({title,kind:file?'Données':url?'Référence':'Note',summary:text,method:'Saisie locale',
        limits:'Contenu déclaré par l’auteur.',citations,files:file?[file]:[],parent:parent?.id});
      this.revision.set(null);editor.reset();this.message.set('Ressource enregistrée.');
    }catch(e){this.message.set(e instanceof Error?e.message:'Stockage impossible.');}
    finally{this.busy.set(false);}
  }
  async file(d:DocumentInfo,i:number){
    try{
      const f=(await this.store.content(d)).files[i];
      const a=document.createElement('a');a.href=URL.createObjectURL(f.slice(0,f.size,'application/octet-stream'));a.download=d.attachments[i].name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    }catch{this.message.set('Fichier indisponible.');}
  }
  async result(d:DocumentInfo){
    try{exportJson('lunaris-ressource',{info:d,data:(await this.store.content(d)).data});}
    catch{this.message.set('Contenu indisponible.');}
  }
  manifest(){exportJson('lunaris-projet',{project:this.store.active(),documents:this.store.documents(),exported:Date.now(),includesFiles:false});}
}

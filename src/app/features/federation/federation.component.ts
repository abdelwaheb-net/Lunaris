import { MembersComponent } from '../universal/members.component';
import { ReportHandoff } from '../investigation/handoff';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { config } from '../../core/config';
import { record, Remote } from '../../core/remote';
import { Provenance } from '../../core/provenance';

interface Publication {org:string;space:string;title:string;abstract:string;url:string;published:string}
interface Entry {id:string;parent:string|null;created:string;kind:string;title:string;content:string;mine:boolean}
interface Space {org:string;space:string;label:string;kind:string;role:string;permissions:string[];records:Entry[]}
const slug=/^[\w-]{1,64}$/;
function valid(v:unknown,org:string,space:string):v is Space{
  return record(v)&&v['org']===org&&v['space']===space&&typeof v['label']==='string'&&typeof v['kind']==='string'&&
    typeof v['role']==='string'&&Array.isArray(v['permissions'])&&v['permissions'].every(p=>typeof p==='string')&&
    Array.isArray(v['records'])&&v['records'].length<=80&&v['records'].every(r=>record(r)&&
      ['id','created','kind','title','content'].every(k=>typeof r[k]==='string')&&
      typeof r['mine']==='boolean'&&(r['parent']===null||typeof r['parent']==='string'));
}
@Component({
  imports:[RouterLink,MembersComponent],
  template:`
  <main class="module stack">
    <header><p class="kicker">Global Research Federation</p><h1>Fédération scientifique</h1>
      <p>Les contributions d’une équipe restent dans son espace authentifié. Les projets personnels restent indépendants.</p></header>
    <div class="grid">
      <a class="panel" routerLink="/projets"><h2>Projets personnels →</h2><p>Versions, discussions, échanges de résumés sur sélection explicite.</p></a>
      <a class="panel" routerLink="/participer"><h2>Science participative →</h2><p>Classifications, commentaires et comparaison de contributions.</p></a>
      <a class="panel" routerLink="/provenance"><h2>Bibliothèque de calculs →</h2><p>Retrouver les résultats et vérifier les signatures.</p></a>
    </div>
    <article class="panel stack">
      <h2>Organisation · équipe, laboratoire ou groupe</h2>
      @if(!enabled){<p>Service désactivé. Un serveur HTTPS authentifié et des appartenances PostgreSQL sont nécessaires pour consulter les espaces distants.</p>
        <a routerLink="/reglages">Intégrations →</a>}
      @else{
        <form class="row" (submit)="$event.preventDefault();load(org.value,space.value)">
          <label>Organisation<input #org required maxlength="64" (input)="close()"></label>
          <label>Espace<input #space required maxlength="64" (input)="close()"></label>
          <button [disabled]="busy()">Ouvrir ou synchroniser</button>
          <button type="button" (click)="close()">Fermer l’espace</button>
        </form>
        <p role="status">{{ message() }}</p>
      }
    </article>
    @if(enabled){
      <details class="panel">
        <summary>Bibliothèque publique · publications approuvées par l’opérateur</summary>
        <div class="stack">
          <div class="row"><button [disabled]="library.status()==='loading'" (click)="browse()">Consulter les publications</button>
            <input #search type="search" placeholder="Organisation ou titre" aria-label="Rechercher une publication" (input)="keyword.set(search.value)"></div>
          @if(library.status()==='error'){<p>Bibliothèque publique indisponible.</p>}
          @if(library.data()){
            @for(p of publicRows();track $index){
              <article class="rule"><small>{{ p.org }} · {{ p.space }} · {{ p.published }}</small>
                <h3><a [href]="p.url" target="_blank" rel="noopener noreferrer">{{ p.title }} ↗</a></h3><p>{{ p.abstract }}</p>
              </article>
            } @empty {<p>Aucune publication pour cette sélection.</p>}
          }
        </div>
      </details>
    }
    @if(current();as room){
      <section class="panel stack">
        <p class="kicker">{{ room.org }} / {{ room.space }} · {{ room.kind }} · {{ profiles[room.role]||room.role }}</p>
        <h2>{{ room.label }}</h2>
        @if(room.role==='owner'){<app-space-members [org]="room.org" [space]="room.space"/>}
        <small>Activité accessible · {{ room.records.length }} contributions affichables, dont {{ authored() }} de ce compte. Fenêtre limitée aux 80 dernières.</small>
        <a routerLink="/depots">Préparer une contribution depuis les dépôts →</a>
        @if(room.permissions.length){
          <form class="stack" (submit)="$event.preventDefault();post(room,kind.value,title.value,body.value,parent.value)">
            <div class="row"><label>Contribution<select #kind>@for(p of room.permissions;track p){<option>{{ p }}</option>}</select></label>
              <label>Rattachement<select #parent><option value="">Sans parent</option>
              @for(r of room.records;track r.id){<option [value]="r.id">#{{ r.id }} · {{ r.title }}</option>}</select></label></div>
            @if(draft;as preparedText){<p>Résumé personnel disponible. Vérifiez le contenu et les destinataires avant publication.</p>
              <button type="button" (click)="title.value=preparedText.title;body.value=preparedText.body">Charger le résumé dans ce formulaire</button>}
            <label>Titre<input #title required maxlength="180"></label>
            <label>Texte visible par tous les membres<textarea #body required rows="4" maxlength="6000"></textarea></label>
            <small>Reliez les commentaires, annotations, révisions, responsabilités et avis au document concerné. Un avis indépendant doit concerner un autre auteur. Une publication reste interne au groupe. Vérifiez les données personnelles avant envoi.</small>
            <button class="primary" [disabled]="busy()">Relire et confirmer l’envoi</button>
          </form>
        }
        <label>Filtrer les 80 dernières contributions<input #q type="search" (input)="filter.set(q.value)"></label>
        @for(r of visible();track r.id){
          <article class="rule"><small>{{ r.kind }} · #{{ r.id }} {{ r.parent?'→ #'+r.parent:'' }} · {{ r.created }} {{ r.mine?'· moi':'' }}</small>
            <h3>{{ r.title }}</h3><p>{{ r.content }}</p></article>
        }@empty{<p>Aucun résultat.</p>}
      </section>
    }
  </main>`,
  styles:['article p{white-space:pre-wrap;overflow-wrap:anywhere}']
})
export class FederationComponent implements OnDestroy{
  readonly enabled=config.federation;
  private readonly handoff=inject(ReportHandoff);
  private readonly prepared=this.handoff.take();
  get draft(){return this.handoff.visible(this.prepared);}
  readonly profiles:Record<string,string>={owner:'Administrateur',editor:'Chercheur',student:'Étudiant',contributor:'Contributeur',reader:'Observateur'};
  readonly current=signal<Space|null>(null);readonly message=signal('');readonly busy=signal(false);
  readonly filter=signal('');
  readonly authored=computed(()=>this.current()?.records.filter(r=>r.mine).length??0);
  readonly visible=computed(()=>this.current()?.records.filter(r=>[r.kind,r.title,r.content].join(' ').toLowerCase().includes(this.filter().toLowerCase()))??[]);
  private readonly audit=inject(Provenance);
  readonly library=new Remote<Publication[]>();
  readonly keyword=signal('');
  readonly publicRows=computed(()=>this.library.data()?.filter(r=>
    [r.org,r.space,r.title].join(' ').toLowerCase().includes(this.keyword().toLowerCase()))??[]);
  browse(){
    if(!this.enabled||location.protocol!=='https:')return;
    void this.library.load(async signal=>{
      const response=await fetch('/api/publications',{mode:'same-origin',redirect:'error',credentials:'omit',signal});
      if(!response.ok)throw new Error();
      const v:unknown=await response.json();
      if(!record(v)||!Array.isArray(v['publications'])||v['publications'].length>200)throw new Error();
      return v['publications'].filter((p:unknown):p is Publication=>record(p)&&
        ['org','space','title','abstract','url','published'].every(k=>typeof p[k]==='string')&&String(p['url']).startsWith('https://'));
    });
  }
  private pending?:AbortController;
  close(){this.pending?.abort();this.pending=undefined;this.current.set(null);this.filter.set('');this.message.set('');this.busy.set(false);}
  ngOnDestroy(){this.close();}
  post(room:Space,kind:string,title:string,content:string,parent:string){
    if(room!==this.current()||!room.permissions.includes(kind)||this.busy())return;
    if(!parent&&['Annotation','Commentaire','Révision','Responsabilité','Avis indépendant'].includes(kind)){this.message.set('Sélectionnez le document de rattachement.');return;}
    if(window.confirm('Publier dans '+room.org+' / '+room.space+' ?\n'+kind+' · '+title+'\n'+content))
      void this.load(room.org,room.space,{kind,title,content,parent:parent||null,consent:true});
  }
  async load(org:string,space:string,data?:unknown){
    if(!this.enabled||this.busy())return;
    if(!slug.test(org)||!slug.test(space)||location.protocol!=='https:'){this.close();this.message.set('Identifiants invalides ou HTTPS indisponible.');return;}
    this.close();
    const ctrl=this.pending=new AbortController();
    this.busy.set(true);
    const timeout=window.setTimeout(()=>ctrl.abort(),15000);
    try{
      const response=await fetch('/api/federation/'+org+'/'+space,{credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',
        method:data?'POST':'GET',signal:ctrl.signal,body:data?JSON.stringify(data):undefined,headers:{'Content-Type':'application/json'}});
      if(!response.ok)throw new Error();
      const result:unknown=await response.json();
      if(!valid(result,org,space)||this.pending!==ctrl)throw new Error();
      this.current.set(result);
      this.message.set('Synchronisé · '+new Date().toISOString());
      this.audit.log('Fédération',data?'Contribution transmise avec accord':'Accès autorisé');
    }catch{if(this.pending===ctrl)this.message.set('Accès refusé ou synchronisation incertaine. Actualisez avant un nouvel envoi.');}
    finally{clearTimeout(timeout);if(this.pending===ctrl)this.busy.set(false);}
  }
}

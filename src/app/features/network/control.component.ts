import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AstronomicalEventsService } from '../../core/astronomical-events.service';
import { NotificationService } from '../notifications/notifications.service';
import { NetworkStore, Campaign, sameSite } from './network';

@Component({
  imports:[RouterLink],
  template:`
    <main class="module stack">
      <header><p class="kicker">Cosmic Mission Control · {{ net.site().city }}</p><h1>Campagnes et missions</h1>
        <div class="row"><a routerLink="/reseau">Observatoires →</a><a routerLink="/missions">Missions spatiales et lancements →</a>
          <a routerLink="/conception">Simulateur de transfert →</a></div></header>
      <section class="grid">
        <article class="panel"><p class="kicker">Campagnes locales</p><b class="metric">{{ net.campaigns().length }}</b></article>
        <article class="panel"><p class="kicker">Objectifs déclarés terminés</p><b class="metric">{{ done() }} / {{ tasks().length }}</b></article>
        <article class="panel"><p class="kicker">Ressources sur ce site</p><b class="metric">{{ net.here().length }}</b></article>
      </section>
      <div class="split">
        <form class="panel stack" #form (submit)="$event.preventDefault();create(title.value,when.value,goals.value,simulation.checked,project.value)">
          <h2>Nouvelle campagne</h2>
          <label>Titre<input #title required maxlength="100"></label>
          <label class="row"><input #simulation type="checkbox" checked>Mission virtuelle · simulation</label>
          <label>Projet<select #project><option value="">Indépendant</option>
            @for(p of net.projects.projects();track p.id){<option [value]="p.id" [selected]="p.id===net.projects.active()?.id">{{ p.name }}</option>}</select></label>
          <label>Date locale · {{ net.site().timezone }}<input type="datetime-local" #when required></label>
          @if(net.planner.best();as best){
            <button type="button" (click)="when.value=time.input(best.time)">Créneau calculé · {{ net.planner.name() }} · {{ time.format(best.time,'stamp') }}</button>
          }
          <label>Objectifs · un par ligne<textarea #goals rows="4" required maxlength="2000"></textarea></label>
          <div class="row">@for(i of net.here();track i.id){
            <button type="button" [disabled]="i.status!=='Disponible'" [attr.aria-pressed]="gear().includes(i.id)" (click)="toggle(i.id)">{{ i.name }}</button>
          } @empty {<a routerLink="/reseau">Ajouter un instrument →</a>}</div>
          <details><summary>Sites partenaires · instant commun</summary>
            <p>Coordination locale, sans réservation distante. Chaque partenaire utilise la même date UTC.</p>
            @for(p of net.sites().slice(1);track key(p)){
              <label class="row"><input type="checkbox" [checked]="partners().includes(key(p))" (change)="participate(key(p))">{{ p.city }} · {{ p.timezone }}</label>
            } @empty {<small>Enregistrez d’autres sites dans Observatoires.</small>}
          </details>
          <button class="primary">Planifier</button><small role="status">{{ net.message() }}</small>
        </form>
        <aside class="panel stack">
          <h2>Calendrier du site</h2>
          @for(e of events().slice(0,6);track $index){
            <button (click)="when.value=time.input(e.time);title.value=e.title">{{ e.title }} · {{ time.format(e.time,'stamp') }}</button>
          }
          <a routerLink="/evenements">Tous les événements →</a>
          <p>Les dates restent prévisionnelles. Le suivi des tâches est manuel. Aucun instrument n’est commandé.</p>
        </aside>
      </div>
      <section class="panel stack"><div class="row between">
        <h2>Journal des opérations</h2><label class="row"><input type="checkbox" #here (change)="local.set(here.checked)">Site actif uniquement</label></div>
        <p role="status">{{ message() }}</p>
        @for(c of campaigns();track c.id){
          <article class="rule stack">
            <div class="row between"><span class="tag">{{ c.mode }}</span><small>{{ stamp(c.at) }} UTC · {{ c.site.city }} · {{ projectName(c.project) }}</small></div>
            <h3>{{ c.title }}</h3>@if(c.durationMinutes){<small>{{ c.durationMinutes }} min · réservation locale</small>}<small>{{ c.gear.join(' / ')||'Sans instrument réservé' }}</small>
            @for(g of c.goals;track $index;let index=$index){
              <label class="row"><input type="checkbox" [checked]="g.done" (change)="net.toggle(c,index)">{{ g.name }}</label>
            }
            <details><summary>Sessions par site · carnet de campagne</summary>
              @for(p of sites(c);track key(p)){
                <div class="rule stack"><b>{{ p.city }} · {{ localDate(c.at,p) }} · {{ p.timezone }}</b>
                  <label>Compte rendu ou résultat<textarea #note maxlength="1000"></textarea></label>
                  <button (click)="net.journal(c,note.value,p);note.value=''">Consigner localement</button>
                </div>
              }
              <small>Le résumé archivé inclut les quatre derniers comptes rendus. Vérifiez-les avant tout partage.</small>
            </details>
            <details><summary>Historique · {{ c.log.length }}</summary>
              @for(op of c.log;track $index){<p>{{ stamp(op.time) }} UTC · {{ op.action }}</p>}</details>
            <div class="row">
              <button (click)="net.export(c)">Rapport JSON</button>
              @if(c.project){<button (click)="archive(c)">Archiver dans le projet associé</button>}
              @if(same(c)&&c.at>time.now()){
                <button [attr.aria-pressed]="alerts.pinned(c.at,label(c))" (click)="alerts.togglePin(c.at,label(c),true)">Rappel du site</button>
              }
            </div>
          </article>
        } @empty {<p>Aucune campagne dans cette sélection.</p>}
      </section>
    </main>`
})
export class ControlComponent{
  readonly net=inject(NetworkStore);
  readonly time=this.net.planner.time;
  readonly events=inject(AstronomicalEventsService).upcoming;
  readonly alerts=inject(NotificationService);
  readonly gear=signal<string[]>([]);
  readonly local=signal(false);
  readonly message=signal('');
  readonly campaigns=computed(()=>this.net.campaigns().filter(c=>!this.local()||this.same(c)));
  readonly tasks=computed(()=>this.net.campaigns().flatMap(c=>c.goals));
  readonly done=computed(()=>this.tasks().filter(g=>g.done).length);
  projectName(id:string){return this.net.projects.projects().find(p=>p.id===id)?.name??'Indépendant';}
  readonly partners=signal<string[]>([]);
  key(p:Campaign['site']){return [p.latitude,p.longitude].join('/');}
  participate(key:string){this.partners.update(list=>list.includes(key)?list.filter(v=>v!==key):[...list,key]);}
  sites(c:Campaign){return [c.site,...(c.partners??[])];}
  same(c:Campaign){return this.sites(c).some(p=>sameSite(p,this.net.site()));}
  localDate(t:number,p:Campaign['site']){return new Date(t).toLocaleString('fr-FR',{timeZone:p.timezone});}
  stamp(t:number){return new Date(t).toISOString().slice(0,16).replace('T',' ');}
  label(c:Campaign){return c.mode+' · '+c.title;}
  toggle(id:string){this.gear.update(list=>list.includes(id)?list.filter(item=>item!==id):[...list,id]);}
  create(title:string,when:string,goals:string,virtual:boolean,project:string){
    const selected=this.net.here().filter(i=>this.gear().includes(i.id)).map(i=>i.id);
    const partners=this.net.sites().slice(1).filter(p=>this.partners().includes(this.key(p)));
    if(this.net.create(title,when,goals,virtual,selected,project,partners)){this.gear.set([]);this.partners.set([]);}
  }
  async archive(c:Campaign){
    try{await this.net.projects.append(this.net.report(c),c.project);this.message.set('Rapport déposé dans '+this.projectName(c.project));}
    catch{this.message.set('Archivage impossible. Exportez le rapport localement.');}
  }
}

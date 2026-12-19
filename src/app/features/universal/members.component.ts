import { Component, OnDestroy, inject, input, signal } from '@angular/core';
import { record } from '../../core/remote';
import { Provenance } from '../../core/provenance';
interface Member {actor:string;role:string;active:boolean}
@Component({
  selector:'app-space-members',
  template:`
    <details class="panel">
      <summary>Administration de l’espace</summary>
      <p>Seuls les comptes déjà provisionnés dans cet espace sont modifiables. La désactivation retire l’accès aux requêtes ultérieures. Les propriétaires relèvent de l’opérateur.</p>
      <button type="button" [disabled]="busy()" (click)="load()">Consulter les membres</button>
      <p role="status">{{ notice() }}</p>
      @for(m of members();track m.actor){
        <div class="row rule">
          <b>{{ m.actor }}</b><span>{{ m.active?'Actif':'Inactif' }}</span>
          @if(m.role!=='owner'){
            <select #role aria-label="Rôle du membre">
              @for(item of roles;track item[0]){<option [value]="item[0]" [selected]="m.role===item[0]">{{ item[1] }}</option>}
            </select>
            <button [disabled]="busy()" (click)="load(m,role.value,m.active)">Modifier le rôle</button>
            <button [disabled]="busy()" (click)="load(m,m.role,!m.active)">{{ m.active?'Désactiver':'Activer' }}</button>
          }@else{<span>Administrateur</span>}
        </div>
      }
    </details>`
})
export class MembersComponent implements OnDestroy{
  readonly org=input.required<string>();readonly space=input.required<string>();readonly busy=signal(false);
  readonly members=signal<Member[]>([]);readonly notice=signal('');
  readonly roles=[['reader','Observateur'],['student','Étudiant'],['contributor','Contributeur'],['editor','Chercheur']];
  private readonly audit=inject(Provenance);private readonly stop=new AbortController();
  ngOnDestroy(){this.stop.abort();}
  async load(member?:Member,role='',active=false){
    const org=this.org(),space=this.space();
    if(this.busy()||location.protocol!=='https:'||![org,space].every(s=>/^[\w-]{1,64}$/.test(s)))return;
    if(member&&!window.confirm('Appliquer à '+member.actor+' dans '+org+' / '+space+' le rôle '+role+' avec accès '+(active?'actif':'désactivé')+' ?'))return;
    this.busy.set(true);this.members.set([]);this.notice.set('Accès en cours…');
    try{
      const res=await fetch('/api/federation/'+org+'/'+space+'/members',{method:member?'POST':'GET',credentials:'same-origin',mode:'same-origin',redirect:'error',cache:'no-store',
        headers:{'Content-Type':'application/json'},signal:AbortSignal.any([this.stop.signal,AbortSignal.timeout(12000)]),
        body:member?JSON.stringify({member:member.actor,role,active,prior:member.role,wasActive:member.active,consent:true}):undefined});
      if(!res.ok)throw new Error();
      const data:unknown=await res.json();
      if(!record(data)||data['org']!==org||data['space']!==space||!Array.isArray(data['members']))throw new Error();
      this.members.set(data['members'].filter((r:unknown):r is Member=>record(r)&&typeof r['actor']==='string'&&typeof r['role']==='string'&&typeof r['active']==='boolean').slice(0,100));
      this.notice.set('Liste actualisée · 100 comptes maximum.');this.audit.log('Fédération',member?'Accès mis à jour':'Liste des membres consultée');
    }catch{this.notice.set('Accès impossible ou version modifiée. Actualisez la liste avant toute nouvelle demande.');}
    finally{this.busy.set(false);}
  }
}

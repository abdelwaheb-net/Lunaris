import { Injectable, inject, signal } from '@angular/core';
import { DocumentInfo, Workspace } from '../../core/workspace';
import { config } from '../../core/config';
import { record } from '../../core/remote';
import { exportJson } from '../../core/research-state';

interface Summary {title:string;summary:string;method:string;limits:string;created:number;version:number}
function summary(d:DocumentInfo):Summary{
  const {title,summary,method,limits,created,version}=d;
  return {title,summary,method,limits,created,version};
}
function decode(value:unknown):Summary[]{
  if(!record(value)||value['schema']!=='lunaris-brief-1'||!Array.isArray(value['entries'])||!value['entries'].length||value['entries'].length>50)
    throw new Error('Dossier de partage incompatible.');
  return value['entries'].map((row:unknown)=>{
    if(!record(row)||typeof row['title']!=='string'||typeof row['summary']!=='string'||typeof row['method']!=='string'||typeof row['limits']!=='string'||
      !row['title'].trim()||row['title'].length>600||row['summary'].length>5000||row['method'].length>1500||row['limits'].length>1500||
      typeof row['version']!=='number'||!Number.isSafeInteger(row['version'])||row['version']<1||
      typeof row['created']!=='number'||!Number.isSafeInteger(row['created'])||!Number.isFinite(new Date(row['created']).getTime()))throw new Error('Résumé invalide.');
    return {title:row['title'],summary:row['summary'],method:row['method'],limits:row['limits'],created:row['created'],version:row['version']};
  });
}

@Injectable()
export class Exchange{
  private readonly workspace=inject(Workspace);
  readonly selected=signal<string[]>([]);
  readonly incoming=signal<Summary[]>([]);
  readonly status=signal('');
  readonly role=signal('');
  readonly room=signal('');
  change(room:string){this.role.set('');this.room.set(room);this.incoming.set([]);this.status.set('');}
  readonly server=!!config.collaboration;
  readonly busy=signal(false);
  reset(){this.change('');this.selected.set([]);this.incoming.set([]);this.status.set('');}
  toggle(id:string){
    if(this.selected().length>=50&&!this.selected().includes(id)){this.status.set('Limite de 50 entrées par envoi.');return;}
    this.selected.update(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  }
  private packet(){
    const packet={schema:'lunaris-brief-1',entries:this.workspace.documents().filter(d=>this.selected().includes(d.id)).map(summary)};
    decode(packet);
    if(new Blob([JSON.stringify(packet,null,2)]).size>1024*1024)throw new Error('Partage supérieur à 1 Mio. Réduisez la sélection.');
    return packet;
  }
  download(){
    try{exportJson('lunaris-partage',this.packet());this.status.set('Sélection exportée.');}
    catch(e){this.status.set(e instanceof Error?e.message:'Export indisponible.');}
  }
  async importFile(file?:File){
    if(!file)return;
    this.busy.set(true);
    try{
      if(file.size>1024*1024)throw new Error();
      this.incoming.set(decode(JSON.parse(await file.text())));
      this.status.set('Aperçu externe · identité et origine non vérifiées.');
    }catch{this.incoming.set([]);this.status.set('Seul un partage JSON Lunaris de 1 Mio maximum est accepté.');}
    finally{this.busy.set(false);}
  }
  async keep(entry:Summary){
    try{
      await this.workspace.append({kind:'Contribution',title:entry.title,summary:entry.summary,limits:'Contribution externe non vérifiée. '+entry.limits,
        method:entry.method,citations:[],data:entry});
      this.incoming.update(list=>list.filter(e=>e!==entry));
      this.status.set('Copie locale ajoutée au projet.');
    }catch{this.status.set('Impossible de conserver la contribution.');}
  }
  async sync(room:string,send:boolean){
    if(!config.collaboration||this.busy()||room!==this.room())return;
    if(send&&!['owner','editor'].includes(this.role())){this.status.set('Consultez les droits du groupe avant tout envoi.');return;}
    if(!/^[\w-]{1,80}$/.test(room)){this.status.set('Identifiant de groupe invalide.');return;}
    if(send&&(!this.selected().length||!window.confirm('Envoyer les résumés sélectionnés au groupe '+room+' ?')))return;
    this.incoming.set([]);
    this.busy.set(true);
    try{
      const url=new URL(config.collaboration.replace(/\/$/,'')+'/'+room,document.baseURI);
      if(url.origin!==location.origin||url.protocol!=='https:')throw new Error('Le partage exige un serveur HTTPS de même origine.');
      const response=await fetch(url,{method:send?'POST':'GET',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/json'},body:send?JSON.stringify(this.packet()):undefined});
      if(room!==this.room())return;
      if(!response.ok)throw new Error('Accès refusé ou service indisponible · '+response.status);
      const body:unknown=await response.json();
      if(room!==this.room())return;
      if(!record(body)||typeof body['role']!=='string'||!['owner','editor','reader'].includes(body['role']))throw new Error('Rôle non vérifié.');
      this.role.set(body['role']);
      if(!send){
        this.incoming.set(record(body)&&Array.isArray(body['entries'])&&!body['entries'].length?[]:decode(body));
      }
      this.status.set(send?'Résumés transmis au groupe.':'Contributions reçues · aucune validation scientifique.');
    }catch(e){this.role.set('');this.status.set(e instanceof Error?e.message:'Service indisponible.');}
    finally{this.busy.set(false);}
  }
}

import { Injectable, InjectionToken, computed, inject, DestroyRef } from '@angular/core';
import { JournalService, Observation } from '../community/journal.service';
import { LunarisText } from '../../core/lunaris-text';
import { Remote } from '../../core/remote';

export const verification = ['pending','confirmed','unconfirmed','rejected'] as const;
export type Verification = typeof verification[number];
export interface CrescentObservation {
  instant:number;
  country:string;
  coordinates?:[number,number];
  seen:boolean;
  weather:string;
  method:string;
  status:Verification;
}
export type Report = Observation & {hilal:CrescentObservation};
export interface Announcement {
  year:number; month:number; date:string; authority:string; source:string;
}
// An operator may supply an authenticated, read-only provider. Local journal entries
// are never uploaded or promoted to confirmed observations by this client.
export interface CrescentGateway {
  read(signal:AbortSignal):Promise<{reports:Report[];announcements:Announcement[]}>;
}
export const CRESCENT_GATEWAY = new InjectionToken<CrescentGateway>('Lunaris Hilal reports');

@Injectable()
export class CrescentObservationService {
  readonly journal=inject(JournalService);
  readonly ui=inject(LunarisText);
  readonly gateway=inject(CRESCENT_GATEWAY,{optional:true});
  private readonly externalImages=new Map<Blob,string>();
  readonly feed=new Remote<{reports:Report[];announcements:Announcement[]}>();
  readonly reports=computed(()=>{
    const local=this.journal.history().filter((e):e is Report=>!!e.hilal&&!e.draft);
    return [...local,...(this.feed.data()?.reports??[])].sort((a,b)=>b.hilal.instant-a.hilal.instant);
  });
  constructor(){
    inject(DestroyRef).onDestroy(()=>{
      for(const url of this.externalImages.values())URL.revokeObjectURL(url);
    });
    const gateway=this.gateway;
    if(gateway)void this.feed.load(signal=>gateway.read(signal));
  }
  photo(row:Report){
    const blob=row.photo;
    if(!blob || !['image/jpeg','image/png','image/webp'].includes(blob.type))return null;
    const local=this.journal.urls.get(row.id);
    if(local)return local;
    if(!this.externalImages.has(blob))this.externalImages.set(blob,URL.createObjectURL(blob));
    return this.externalImages.get(blob);
  }
  status(value:Verification){
    const t=this.ui.t;
    return {
      pending:t('En attente','Pending','قيد المراجعة'),
      confirmed:t('Confirmée','Confirmed','مؤكدة'),
      unconfirmed:t('Non confirmée','Unconfirmed','غير مؤكدة'),
      rejected:t('Rejetée','Rejected','مرفوضة')
    }[value];
  }
  outcome(seen:boolean){
    return seen?this.ui.t('Croissant vu','Seen','تمت الرؤية'):this.ui.t('Non vu','Not seen','لم تتم الرؤية');
  }
  get scope(){
    return this.gateway ? this.ui.t('Carnet et rapports de la communauté','Journal and community reports','السجل وتقارير المجتمع') :
      this.ui.t('Carnet privé sur cet appareil. Aucun serveur communautaire connecté.',
        'Private journal on this device. No community server connected.','سجل خاص على هذا الجهاز. لا يوجد اتصال بخادم مجتمعي.');
  }
}

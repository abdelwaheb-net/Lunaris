import { signal } from '@angular/core';
import { record } from '../../core/remote';
import { TelescopeAdapter } from '../community/programs';

export class TelemetryBridge implements TelescopeAdapter {
  readonly issue=signal('En erreur');
  async telemetry(signal:AbortSignal){
    this.issue.set('En erreur');
    if(location.protocol!=='https:')throw new Error();
    const res=await fetch('/api/telemetry',{signal,credentials:'same-origin',redirect:'error',cache:'no-store',mode:'same-origin'});
    if(!res.ok){
      if(res.status===423)this.issue.set('Occupé');
      if(res.status===409)this.issue.set('Déconnecté');
      if(res.status===503)this.issue.set('Indisponible');
      throw new Error();
    }
    const row:unknown=await res.json();
    if(!record(row)||row['connected']!==true||typeof row['device']!=='string'||typeof row['observed']!=='number'||
      typeof row['altitude']!=='number'||typeof row['azimuth']!=='number')throw new Error();
    return {device:row['device'],observed:row['observed'],altitude:row['altitude'],azimuth:row['azimuth']};
  }
}

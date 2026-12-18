import { record } from '../../core/remote';
import { TelescopeAdapter } from '../community/programs';

export class TelemetryBridge implements TelescopeAdapter {
  async telemetry(signal:AbortSignal){
    if(location.protocol!=='https:')throw new Error();
    const res=await fetch('/api/telemetry',{signal,credentials:'same-origin',redirect:'error',cache:'no-store',mode:'same-origin'});
    if(!res.ok)throw new Error();
    const row:unknown=await res.json();
    if(!record(row)||typeof row['device']!=='string'||typeof row['observed']!=='number'||
      typeof row['altitude']!=='number'||typeof row['azimuth']!=='number')throw new Error();
    return {device:row['device'],observed:row['observed'],altitude:row['altitude'],azimuth:row['azimuth']};
  }
}

import { record } from '../../core/remote';
import type { EngineGateway } from './lab';
import type { Recipe } from './registry';

export interface RemoteSeries{
  ticket:string;model:string;version:string;engine:string;limits:string;method:string;
  x:number[];y:number[];xUnit:string;yUnit:string;
}
const states=['queued','running','failed','complete','cancelled'] as const;
export class HttpEngine implements EngineGateway{
  constructor(readonly label:string,readonly models:string[]){}
  private async send(path:string,signal:AbortSignal,body?:unknown){
    if(location.protocol!=='https:')throw new Error();
    const r=await fetch('/api/compute'+path,{signal,mode:'same-origin',credentials:'same-origin',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
    if(!r.ok)throw new Error();
    const v:unknown=await r.json();
    if(!record(v))throw new Error();
    return v;
  }
  async submit(s:Recipe,signal:AbortSignal){
    const v=await this.send('',signal,{model:s.model,version:s.version,params:s.params,consent:true});
    if(typeof v['ticket']!=='string')throw new Error();
    return {ticket:v['ticket']};
  }
  async status(ticket:string,signal:AbortSignal){
    const v=await this.send('/'+ticket,signal);
    const status=states.find(x=>x===v['status']);
    if(!status)throw new Error();return status;
  }
  async cancel(ticket:string,signal:AbortSignal){await this.send('/'+ticket+'/cancel',signal,{consent:true});}
  async result(ticket:string,signal:AbortSignal):Promise<RemoteSeries>{
    const r=await this.send('/'+ticket+'/result',signal);
    const x=r['x'],y=r['y'];
    if(r['ticket']!==ticket||!Array.isArray(x)||!Array.isArray(y)||x.length<2||x.length>3000||x.length!==y.length||
      !x.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<1e90&&(!i||v>x[i-1]))||!y.every(v=>Number.isFinite(v)&&Math.abs(v)<1e90)||
      !['model','version','method','engine','limits','xUnit','yUnit'].every(k=>typeof r[k]==='string'&&r[k].length<=500))throw new Error();
    return {ticket,x,y,model:String(r['model']),version:String(r['version']),method:String(r['method']),engine:String(r['engine']),
      limits:String(r['limits']),xUnit:String(r['xUnit']),yUnit:String(r['yUnit'])};
  }
}

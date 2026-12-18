// Host-owned model definitions and scheduler. No client-selected executable, path or URL.
const response=(status,data={})=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const id=/^[A-Za-z0-9_-]{1,120}$/;
async function body(request){
  if(!request.body||request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error();
  let size=0;
  const chunks=[];
  for await(const chunk of request.body){
    if((size+=chunk.byteLength)>8192)throw new Error();
    chunks.push(chunk);
  }
  const value=JSON.parse(await new Blob(chunks).text());
  if(value?.consent!==true)throw new Error();
  return value;
}
function bounded(params,definition){
  if(!params||typeof params!=='object'||Array.isArray(params))return false;
  const fields=Object.entries(definition.fields);
  return fields.length>0&&fields.length<=32&&Object.keys(params).length===fields.length&&
    fields.every(([k,f])=>Object.hasOwn(params,k)&&Number.isFinite(params[k])&&params[k]>=f.min&&params[k]<=f.max&&
      (!f.integer||Number.isInteger(params[k])))&&definition.valid(params)===true;
}
export function createComputing({authenticate,consumeQuota,compute}){
  const origin=process.env.LUNARIS_ORIGIN;
  return async request=>{
    if(!compute||!authenticate||!consumeQuota||!origin?.startsWith('https://'))return response(503);
    const url=new URL(request.url),post=request.method==='POST';
    if(url.origin!==origin||(post&&request.headers.get('origin')!==origin)||
      (request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return response(403);
    const route=/^\/api\/compute(?:\/([A-Za-z0-9_-]{1,120})(\/cancel|\/result)?)?$/.exec(url.pathname);
    if(!route||url.search)return response(404);
    const [,ticket,suffix]=route;
    const action=!ticket?'submit':suffix==='/cancel'?'cancel':suffix==='/result'?'result':'status';
    if(request.method!==(['cancel','submit'].includes(action)?'POST':'GET'))return response(405);
    try{
      const actor=await authenticate(request);
      if(!(typeof actor?.id==='string'||Number.isSafeInteger(actor?.id))||!String(actor.id).trim()||
        typeof actor.org!=='string'||!id.test(actor.org))return response(401);
      if(await consumeQuota(actor)!==true)return response(429);
      const owner={org:actor.org,actor:String(actor.id)};
      let data;
      if(post){try{data=await body(request);}catch{return response(400);}}
      const job=ticket?await compute.find(owner,ticket):null;
      if(ticket&&(!job||job.org!==owner.org||job.actor!==owner.actor||job.ticket!==ticket))return response(404);
      const model=job?.model??data?.model,version=job?.version??data?.version;
      if(typeof model!=='string'||!id.test(model)||typeof version!=='string'||!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version))return response(400);
      const definition=compute.catalog.get(model+'@'+version);
      if(!definition||await compute.authorize(actor,action,model,version)!==true)return response(403);
      if(action==='submit'&&!bounded(data.params,definition))return response(400);
      await compute.audit({...owner,model,version,action,ticket,at:Date.now()});
      if(action==='submit'){
        // The host enforces per-owner budgets and reserves resources atomically before accepting.
        const receipt=await compute.enqueue(owner,{model,version,params:data.params},{maxSeconds:300,maxMiB:512,maxParallel:1});
        if(!receipt)return response(429);
        if(typeof receipt.ticket!=='string'||!id.test(receipt.ticket))throw new Error();
        return response(202,{ticket:receipt.ticket});
      }
      if(action==='cancel'){
        await compute.cancel(owner,ticket);return response(202);
      }
      if(action==='status'){
        if(!['queued','running','failed','complete','cancelled'].includes(job.status))throw new Error();
        return response(200,{status:job.status});
      }
      if(job.status!=='complete')return response(409);
      const result=await compute.result(owner,ticket);
      const {x,y,xUnit,yUnit,method,limits,engine}=result;
      if(!Array.isArray(x)||!Array.isArray(y)||x.length!==y.length||x.length<2||x.length>3000||
        !x.every((v,i)=>Number.isFinite(v)&&(!i||v>x[i-1]))||!y.every(Number.isFinite)||
        ![xUnit,yUnit,method,limits,engine].every(v=>typeof v==='string'&&v.trim()&&v.length<=500))return response(502);
      return response(200,{ticket,model,version,x,y,xUnit,yUnit,method,limits,engine});
    }catch{return response(503);}
  };
}

// The host authenticates the session and performs membership checks inside the transaction.
const reply=(status,data={})=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
function brief(item){
  const out={};
  for(const [field,limit] of [['title',600],['summary',5000],['method',1500],['limits',1500]]){
    if(typeof item?.[field]!=='string'||item[field].length>limit)throw new Error('Invalid field');
    out[field]=item[field];
  }
  if(!out.title.trim()||!Number.isSafeInteger(item.created)||!Number.isFinite(new Date(item.created).getTime())||!Number.isSafeInteger(item.version)||item.version<1)throw new Error('Invalid metadata');
  return {...out,created:item.created,version:item.version};
}
async function parse(request){
  if(!request.body||request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error();
  const parts=[];
  let bytes=0;
  for await(const chunk of request.body){
    if((bytes+=chunk.byteLength)>1048576)throw new Error();
    parts.push(chunk);
  }
  const packet=JSON.parse(await new Blob(parts).text());
  if(packet.schema!=='lunaris-brief-1'||!Array.isArray(packet.entries)||!packet.entries.length||packet.entries.length>50)throw new Error();
  return packet.entries.map(brief);
}

export function createResearchGroups({authenticate,consumeQuota,researchRepository}){
  const origin=process.env.LUNARIS_ORIGIN;
  return async request=>{
    if(!origin?.startsWith('https://')||!researchRepository||!authenticate||!consumeQuota)return reply(503);
    const group=new URL(request.url).pathname.slice('/api/research/'.length);
    if(!/^[\w-]{1,80}$/.test(group))return reply(404);
    const write=request.method==='POST';
    if(!write&&request.method!=='GET')return reply(405);
    if(write&&request.headers.get('origin')!==origin||request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin')return reply(403);
    try{
      const actor=await authenticate(request);
      if(!actor?.id||typeof actor.id!=='string'&&!Number.isSafeInteger(actor.id))return reply(401);
      if(await consumeQuota(actor)!==true)return reply(429);
      let entries;
      if(write){try{entries=await parse(request);}catch{return reply(400);}}
      return await researchRepository.transaction(async db=>{
        const role=await db.activeMembership(group,actor.id);
        if(!['owner','editor','reader'].includes(role)||write&&role==='reader')return reply(403);
        if(!write){
          const rows=await db.latestBriefs(group,50);
          await db.audit({actor:actor.id,group,at:Date.now(),count:rows.length,action:'readBriefs'});
          return reply(200,{schema:'lunaris-brief-1',role,entries:rows.slice(0,50).map(brief)});
        }
        const at=Date.now();
        for(const entry of entries)await db.appendBrief({group,author:actor.id,at,entry,state:'unverified'});
        await db.audit({actor:actor.id,group,at,count:entries.length,action:'appendBrief'});
        return reply(201,{role,count:entries.length});
      });
    }catch{return reply(503);}
  };
}

// All private queries carry the complete scope. The host, never a request body, supplies identity.
const reply=(status,data={})=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const kinds=['Projet','Référence','Observation','Annotation','Commentaire','Publication','Révision','Responsabilité','Avis indépendant'];
const linked=['Annotation','Commentaire','Révision','Responsabilité','Avis indépendant'];
const rights={reader:[],student:['Annotation','Commentaire'],contributor:kinds.slice(1,5),editor:[...kinds.slice(0,5),...kinds.slice(6)],owner:kinds};
async function read(request){
  if(!request.body||request.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Error();
  let bytes=0;
  const chunks=[];
  for await(const chunk of request.body){
    bytes+=chunk.byteLength;
    if(bytes>32000)throw new Error();
    chunks.push(chunk);
  }
  const {kind,title,content,parent,consent}=JSON.parse(await new Blob(chunks).text());
  if(consent!==true||!kinds.includes(kind)||typeof title!=='string'||!title.trim()||title.length>180||
    typeof content!=='string'||!content.trim()||content.length>6000||
    parent!==null&&(typeof parent!=='string'||!/^\d{1,18}$/.test(parent))||
    linked.includes(kind)&&!parent)throw new Error();
  return {kind,title:title.trim(),content:content.trim(),parent};
}
export function createFederation({authenticate,consumeQuota,pool}){
  const origin=process.env.LUNARIS_ORIGIN;
  return async request=>{
    if(!origin?.startsWith('https://')||!authenticate||!consumeQuota||!pool)return reply(503);
    const url=new URL(request.url),match=/^\/api\/federation\/([\w-]{1,64})\/([\w-]{1,64})$/.exec(url.pathname);
    if(!match)return reply(404);
    const [,org,space]=match,write=request.method==='POST';
    if(!write&&request.method!=='GET')return reply(405);
    if(url.origin!==origin||(write&&request.headers.get('origin')!==origin)||
      (request.headers.has('sec-fetch-site')&&request.headers.get('sec-fetch-site')!=='same-origin'))return reply(403);
    let db,broken=false;
    try{
      const actor=await authenticate(request);
      if(!actor?.id||(typeof actor.id!=='string'&&!Number.isSafeInteger(actor.id)))return reply(401);
      if(await consumeQuota(actor)!==true)return reply(429);
      let data;
      if(write){try{data=await read(request);}catch{return reply(400);}}
      db=await pool.connect();
      await db.query('BEGIN');
      await db.query("SET LOCAL statement_timeout = '4s'");
      const scope=[org,space,String(actor.id)];
      const membership=(await db.query(
        'SELECT a.role, s.label, s.kind FROM lunaris.access a JOIN lunaris.spaces s USING(org,space) WHERE a.org=$1 AND a.space=$2 AND a.actor=$3 AND a.active FOR SHARE OF a',scope)).rows[0];
      const permissions=membership&&rights[membership.role];
      if(!permissions||(write&&!permissions.includes(data.kind))){
        await db.query('ROLLBACK');return reply(403);
      }
      let id=null;
      if(write){
        if(data.kind==='Avis indépendant'){
          const parent=await db.query('SELECT 1 FROM lunaris.records WHERE org=$1 AND space=$2 AND actor<>$3 AND id=$4 FOR SHARE',[...scope,data.parent]);
          if(!parent.rows.length){await db.query('ROLLBACK');return reply(403);}
        }
        const saved=await db.query(
          'INSERT INTO lunaris.records(org,space,actor,kind,title,content,parent) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id::text',
          [...scope,data.kind,data.title,data.content,data.parent]);
        id=saved.rows[0].id;
      }
      const records=(await db.query(
        'SELECT id::text, parent::text, created, kind, title, content, actor=$3 AS mine FROM lunaris.records WHERE org=$1 AND space=$2 ORDER BY records.id DESC LIMIT 80',scope)).rows;
      await db.query('INSERT INTO lunaris.federation_log(org,space,actor,action,record_id) VALUES($1,$2,$3,$4,$5)',
        [...scope,write?'consented:'+data.kind:'read',id]);
      await db.query('COMMIT');
      return reply(write?201:200,{org,space,...membership,permissions,records});
    }catch{
      if(db)try{await db.query('ROLLBACK');}catch{broken=true;}
      return reply(503);
    }finally{db?.release(broken);}
  };
}

// Separately curated publications. Never query private records for a public request.
export function publicLibrary(publications){
  const library=[];
  if(Array.isArray(publications))for(const row of publications.slice(0,200)){
    if(row?.approved!==true||!['org','space','title','abstract','url','published'].every(k=>typeof row[k]==='string'&&row[k].trim()))continue;
    const {org,space,title,abstract,url,published}=row;
    if(![org,space].every(s=>/^[\w-]{1,64}$/.test(s))||title.length>180||abstract.length>3000||url.length>500||!Number.isFinite(Date.parse(published)))continue;
    try{
      const link=new URL(url);
      if(link.protocol!=='https:'||link.username||link.password)continue;
      library.push({org,space,title,abstract,url:link.href,published});
    }catch{continue;}
  }
  return request=>request.method==='GET'?reply(200,{publications:library}):reply(405);
}

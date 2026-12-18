// Fetch-compatible handlers for a single server. No listeners, no client-selected upstream URLs.
const query='select pl_name,hostname,pl_bmasse,pl_bmasselim,pl_bmassprov,pl_rade,pl_radelim,sy_dist,pl_orbper,pl_orbsmax,discoverymethod,disc_year from pscomppars';
const feeds=new Map([
  ['exoplanets',['https://exoplanetarchive.ipac.caltech.edu/TAP/sync?'+new URLSearchParams({query,format:'json'}),86400]],
  ['launches',['https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=12&format=json',1800]],
  ['news',['https://api.spaceflightnewsapi.net/v4/articles/?limit=12&ordering=-published_at',900]],
  ['aurora',['https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',300]]
]);

async function fetchFeed(url){
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000),headers:{Accept:'application/json'}});
  if(!response.ok||!response.body){await response.body?.cancel();throw new Error();}
  const parts=[];
  let bytes=0;
  for await(const chunk of response.body){
    bytes+=chunk.byteLength;
    if(bytes>12*1024*1024)throw new Error();
    parts.push(chunk);
  }
  const payload=await new Blob(parts).text();
  const result=JSON.parse(payload);
  if(!result||typeof result!=='object')throw new Error();
  return {payload,received:Date.now()};
}

export function createScienceGateway({log=()=>{}}={}){
  const cache=new Map(),pending=new Map();
  return async function science(request){
    if(request.method!=='GET')return new Response(null,{status:405});
    const {pathname,search}=new URL(request.url);
    const key=pathname.slice('/api/science/'.length);
    if(!pathname.startsWith('/api/science/')||search||!feeds.has(key))return new Response(null,{status:404});
    const [url,ttl]=feeds.get(key);
    const start=Date.now();
    let entry=cache.get(key);
    try{
      if(!entry||start-entry.received>=ttl*1000){
        if(!pending.has(key)){
          pending.set(key,fetchFeed(url).then(data=>{cache.set(key,data);return data;}).finally(()=>pending.delete(key)));
        }
        entry=await pending.get(key);
      }
      log({feed:key,status:200,elapsedMs:Date.now()-start});
      return new Response(entry.payload,{headers:{
        'content-type':'application/json; charset=utf-8','x-content-type-options':'nosniff',
        'cache-control':'no-store','x-upstream-received':new Date(entry.received).toISOString()
      }});
    }catch{
      log({feed:key,status:502,elapsedMs:Date.now()-start});
      return new Response(null,{status:502});
    }
  };
}

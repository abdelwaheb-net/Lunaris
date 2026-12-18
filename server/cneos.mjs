// One serial queue per server process. Use a shared worker if deployed in a cluster.
let queue=Promise.resolve();
let retryAfter=0;
export function fetchApproaches(kind,fetchFeed){
  const job=queue.then(async()=>{
    const contact=process.env.LUNARIS_JPL_CONTACT?.trim();
    if(!contact||!/^\S+@\S+\.\S+$/.test(contact)||Date.now()<retryAfter)throw new Error('JPL unavailable');
    const date=days=>new Date(Date.now()+days*86400000).toISOString().slice(0,10);
    const parameters=new URLSearchParams({
      'date-min':date(-30),'date-max':date(kind==='c'?365:60),
      'dist-max':kind==='c'?'0.5':'0.05',kind,neo:kind==='c'?'false':'true',diameter:'true',body:'Earth'
    });
    try{
      const entry=await fetchFeed('https://ssd-api.jpl.nasa.gov/cad.api?'+parameters,
        {'User-Agent':'Lunaris/4.0 ('+contact+')'});
      if(JSON.parse(entry.payload)?.signature?.version!=='1.5')throw new Error('Unexpected JPL version');
      return entry;
    }catch(error){
      retryAfter=Date.now()+15*60000;
      throw error;
    }
  });
  queue=job.catch(()=>{});
  return job;
}

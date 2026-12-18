// Only use curated, redistribution-approved material. No remote fetching or user-provided URLs.
const terms=text=>new Set(text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .split(/[^a-z0-9]+/).filter(word=>word.length>=4&&!['comment','pourquoi','quand','dans','avec','pour','quelle','quelles','cette','peut','sont'].includes(word)));

export function createRetriever(documents=[]){
  const index=documents.map(({title,url,excerpt})=>{
    if(typeof title!=='string'||typeof excerpt!=='string'||typeof url!=='string'||new URL(url).protocol!=='https:'){
      throw new Error('Invalid source');
    }
    return {name:title.slice(0,160),url,text:excerpt.slice(0,1200),tokens:terms(title+' '+excerpt)};
  });
  return question=>{
    const words=[...terms(question)];
    return index.map(doc=>({doc,score:words.filter(word=>doc.tokens.has(word)).length}))
      .filter(hit=>hit.score>0).sort((a,b)=>b.score-a.score).slice(0,3)
      .map(({doc})=>({name:doc.name,url:doc.url,text:doc.text}));
  };
}

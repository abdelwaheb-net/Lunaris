import { Sample } from '../discovery/analysis';
export const eventURL='https://gwosc.org/events/GW150914/';
export const strainURL='https://gwosc.org/GW150914data/H-H1_LOSC_4_V2-1126259446-32.txt.gz';

// Preserve the native cadence and sign. Only the central four seconds enter the lab.
export async function strain(file:File){
  if(!/^(H-H1|L-L1)_LOSC_4_V2-1126259446-32\.txt(\.gz)?$/i.test(file.name)||file.size>8*1024*1024)
    throw new Error('Utilisez le fichier GW150914 H1 ou L1 V2 de 32 s à 4 096 Hz avec son nom original.');
  const stream=file.name.toLowerCase().endsWith('.gz')?file.stream().pipeThrough(new DecompressionStream('gzip')):file.stream();
  const reader=stream.getReader(),decoder=new TextDecoder();
  let text='',size=0;
  try{
    while(true){
      const chunk=await reader.read();
      if(chunk.done)break;
      size+=chunk.value.byteLength;
      if(size>8*1024*1024)throw new Error('Volume décompressé excessif.');
      text+=decoder.decode(chunk.value,{stream:true});
    }
  }finally{await reader.cancel();}
  const samples=(text+decoder.decode()).trim().split(/\r?\n/).filter(line=>line.trim()&&!line.trim().startsWith('#'));
  if(samples.length!==32*4096)throw new Error('Longueur de série GWOSC incohérente.');
  const rows:Sample[]=[];
  for(let n=14*4096;n<18*4096;n++){
    const value=Number(samples[n]);
    if(!Number.isFinite(value))throw new Error('Point de déformation non fini.');
    rows.push({time:n/4096,value});
  }
  return {rows,rejected:0,meta:{GPSSTART:'1126259446',RATE:'4096 Hz',WINDOW:'[14, 18[ s',PROVENANCE:'Fichier déclaré GWOSC, origine non authentifiée'}};
}

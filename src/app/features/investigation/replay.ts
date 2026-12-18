import { record } from '../../core/remote';
import { checksum } from '../../core/workspace';
import { constants, recipe } from '../cosmic/registry';
import { choices } from '../cosmic/comparison';
import { algorithm, Experiment, Protocol, output, validate } from './protocol';

function field(v:unknown,limit:number){
  if(typeof v!=='string'||!v.trim()||v.length>limit)throw new Error();
  return v.trim();
}
// Import only bounded inputs. Never trust foreign reviews, authors, URLs, results or code.
export async function readExperiment(file:File):Promise<{question:string;request:Experiment;origin:string}>{
  if(!file.size||file.size>12*1024*1024)throw new Error();
  const doc:unknown=JSON.parse(await file.text());
  if(!record(doc)||doc['algorithm']!==algorithm||!record(doc['study'])||!record(doc['constants']))throw new Error();
  const supplied=doc['constants'];
  for(const [key,v] of Object.entries(constants))if(supplied[key]!==v)throw new Error();
  const study=doc['study'],v=study['protocol'];
  if(study['schema']!=='investigation-1'||!record(v))throw new Error();
  const question=field(study['question'],500);
  const spec=recipe(v['spec']);
  const protocol:Protocol={spec,key:field(v['key'],60),low:finite(v['low']),high:finite(v['high']),threshold:finite(v['threshold']),
    tolerance:finite(v['tolerance']),count:finite(v['count']),curve:finite(v['curve']),gaussian:v['gaussian']===true,rank:v['rank']===true};
  if(typeof v['gaussian']!=='boolean'||typeof v['rank']!=='boolean'||validate(protocol))throw new Error();
  const request:Experiment={protocol},data=study['data'];
  if(data!==undefined){
    if(!record(data))throw new Error();
    const csv=data['csv'],ch=output(protocol),xUnit=field(data['xUnit'],32),yUnit=field(data['yUnit'],32);
    if(typeof csv!=='string'||!choices(ch.unit).includes(xUnit)||!choices(ch.yUnit).includes(yUnit))throw new Error();
    const raw=new Blob([csv]),lines=csv.trim().split(/\r?\n/);
    if(raw.size>1048576||lines.length<3||lines.length>3001||!['x,y','x,y,sigma'].includes(lines[0].trim())||
       protocol.gaussian&&lines[0].trim()!=='x,y,sigma')throw new Error();
    request.data={csv,xUnit,yUnit,source:field(data['source'],450),version:field(data['version'],120),file:field(data['file'],512),
      offset:finite(data['offset']),checkedBy:'',at:Date.now(),digest:globalThis.crypto?.subtle?await checksum(raw):'SHA-256 indisponible'};
  }else if(protocol.gaussian)throw new Error();
  const origin=file.name+' · '+(globalThis.crypto?.subtle?await checksum(file):'SHA-256 indisponible');
  return {question,request,origin};
}
function finite(v:unknown){
  if(typeof v!=='number'||!Number.isFinite(v))throw new Error();
  return v;
}

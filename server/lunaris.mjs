import {createComputing} from './computing.mjs';
import {createFederation,publicLibrary} from './federation.mjs';
import {createAssistantProxy} from './assistant-proxy.mjs';
import {createScienceGateway} from './science-gateway.mjs';
import {createRetriever} from './retrieval.mjs';
import {createResearchGroups} from './research-groups.mjs';
import {createTelemetry} from './telemetry.mjs';
import {postgresResearchRepository} from './research-postgres.mjs';

export function createLunarisApi({authenticate,consumeQuota,documents=[],log,researchRepository,researchPool,instrument,compute,publications=[]}={}){
  const computing=createComputing({authenticate,consumeQuota,compute});
  const library=publicLibrary(publications);
  const federation=createFederation({authenticate,consumeQuota,pool:researchPool});
  const telemetry=createTelemetry({authenticate,consumeQuota,instrument});
  const repository=researchRepository??(researchPool?postgresResearchRepository(researchPool):null);
  const groups=createResearchGroups({authenticate,consumeQuota,researchRepository:repository});
  const assistant=createAssistantProxy({authenticate,consumeQuota,retrieve:createRetriever(documents)});
  const science=createScienceGateway({log});
  return async request=>{
    const path=new URL(request.url).pathname;
    if(path==='/api/compute'||path.startsWith('/api/compute/'))return computing(request);
    if(path==='/api/publications')return library(request);
    if(path.startsWith('/api/federation/'))return federation(request);
    if(path==='/api/telemetry')return telemetry(request);
    if(path==='/api/assistant')return assistant(request);
    if(path.startsWith('/api/research/'))return groups(request);
    if(path.startsWith('/api/science/'))return science(request);
    return new Response(null,{status:404});
  };
}

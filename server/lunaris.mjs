import {createAssistantProxy} from './assistant-proxy.mjs';
import {createScienceGateway} from './science-gateway.mjs';
import {createRetriever} from './retrieval.mjs';
import {createResearchGroups} from './research-groups.mjs';
import {createTelemetry} from './telemetry.mjs';

export function createLunarisApi({authenticate,consumeQuota,documents=[],log,researchRepository,instrument}={}){
  const telemetry=createTelemetry({authenticate,consumeQuota,instrument});
  const groups=createResearchGroups({authenticate,consumeQuota,researchRepository});
  const assistant=createAssistantProxy({authenticate,consumeQuota,retrieve:createRetriever(documents)});
  const science=createScienceGateway({log});
  return async request=>{
    const path=new URL(request.url).pathname;
    if(path==='/api/telemetry')return telemetry(request);
    if(path==='/api/assistant')return assistant(request);
    if(path.startsWith('/api/research/'))return groups(request);
    if(path.startsWith('/api/science/'))return science(request);
    return new Response(null,{status:404});
  };
}

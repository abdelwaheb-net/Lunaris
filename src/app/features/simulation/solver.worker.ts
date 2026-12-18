import { Scenario, simulate } from './models';
const scope=globalThis as unknown as {onmessage:(e:MessageEvent<Scenario>)=>void;postMessage:(data:unknown)=>void};
scope.onmessage=e=>{
  try{scope.postMessage({result:simulate(e.data,progress=>scope.postMessage({progress}))});}
  catch{scope.postMessage({error:true});}
};

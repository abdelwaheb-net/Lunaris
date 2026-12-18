import { InputPlane, Recipe, processPlanes } from './pipeline';

const scope=globalThis as unknown as {onmessage:(event:MessageEvent<{planes:InputPlane[];recipe:Recipe}>)=>void;postMessage:(value:unknown,transfer:ArrayBuffer[])=>void};
scope.onmessage=({data})=>{
  try{
    const result=processPlanes(data.planes,data.recipe);
    scope.postMessage({result},[result.pixels.buffer as ArrayBuffer]);
  }catch{scope.postMessage({error:'Impossible de traiter ces valeurs. Vérifiez les images et les masques.'},[]);}
};

import { solve } from './solve';
import type { Recipe } from './registry';
const worker=globalThis as unknown as {onmessage:(event:MessageEvent<Recipe>)=>void;postMessage:(message:unknown)=>void};
worker.onmessage=({data})=>{
  try{worker.postMessage({result:solve(data,progress=>worker.postMessage({progress}))});}
  catch{worker.postMessage({error:'Modèle ou paramètres hors domaine numérique.'});}
};

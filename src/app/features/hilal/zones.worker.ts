import lookup from '@photostructure/tz-lookup';
import { evening } from './crescent';
import { models, ratings as classes } from './visibility-models';

export interface GridRequest {date:string;step:number}
export interface Grid extends GridRequest { values:Uint8Array; calculated:number }
export interface Update {progress:number;grid?:Grid}

// One byte per model at each cell. Each centre uses its own local civil date.
addEventListener('message',({data:{date,step}}:MessageEvent<GridRequest>)=>{
  const cols=360/step, rows=168/step;
  const values=new Uint8Array(cols*rows*models.length).fill(classes.indexOf('unknown'));
  for(let y=0;y<rows;y++){
    const latitude=84-(y+.5)*step;
    for(let x=0;x<cols;x++){
      const longitude=-180+(x+.5)*step;
      try{
        const timezone=lookup(latitude,longitude);
        const r=evening(date,{latitude,longitude,timezone,city:'',country:''}).results;
        for(let m=0;m<models.length;m++)values[(y*cols+x)*models.length+m]=classes.indexOf(r[models[m]].rating);
      }catch{/* A failed location stays unclassified. */}
    }
    if(y<rows-1)postMessage({progress:Math.floor((y+1)*100/rows)});
  }
  const data:Update={progress:100,grid:{step,date,values,calculated:Date.now()}};
  postMessage(data);
});

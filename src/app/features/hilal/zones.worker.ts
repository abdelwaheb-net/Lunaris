import lookup from '@photostructure/tz-lookup';
import { evening } from './crescent';
import { Model, zone, Zone } from './visibility-models';

export type Tile = {lat:number; lon:number; areas:Record<Model,Zone>};
export type Update = {rows: Tile[]; progress:number; step:number};

// First give a coarse preview, then replace it with the finer grid.
// A change of model can reuse the same four classifications.
addEventListener('message', ({data: date}: MessageEvent<string>)=>{
  for(const step of [12,6]){
    const rows:Tile[]=[];
    const count=Math.floor(84/step);
    for(let y=-count;y<count;y++){
      const lat=(y+.5)*step;
      for(let lon=-180+step/2;lon<180;lon+=step){
        const place={latitude:lat,longitude:lon,timezone:lookup(lat,lon),city:'',country:''};
        const r=evening(date,place).results;
        rows.push({lat,lon,areas:{Yallop:zone(r.Yallop.rating),Odeh:zone(r.Odeh.rating),
          SAAO:zone(r.SAAO.rating),Istanbul:zone(r.Istanbul.rating)}});
      }
      const fraction=(y+count+1)/(2*count);
      const message:Update={step,progress:Math.round(step===12?20*fraction:20+80*fraction),
        rows:y===count-1?rows:[]};
      postMessage(message);
    }
  }
});

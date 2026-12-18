import { Injectable } from '@angular/core';
import { Remote, getJson, record } from './remote';

export type Pair=[number,number];
interface Catalog {
  stars:{id:number;name:string;mag:number;xy:Pair}[];
  figures:{id:string;lines:Pair[][]}[];
}

@Injectable({providedIn:'root'})
export class StellarCatalog{
  readonly feed=new Remote<Catalog>();
  readonly initial=this.load();
  load(){
    return this.feed.load(async signal=>{
      const data=await getJson(new URL('catalog/sky.json',document.baseURI).href,signal);
      if(!record(data)||!Array.isArray(data['stars'])||!Array.isArray(data['figures']))throw new Error();
      return {stars:data['stars'],figures:data['figures']};
    });
  }
}

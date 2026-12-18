export type Role='Cible'|'Noir maître'|'Plage uniforme normalisée'|'Ignorer';
export interface InputPlane {pixels:Float64Array;role:Role}
export interface Recipe {width:number;height:number;median:boolean;threshold:number}
export interface Peak {x:number;y:number;value:number}
export interface Result {
  pixels:Float64Array;peaks:Peak[];noise:number;background:number;peakCount:number;
  min:number;max:number;low:number;high:number;missing:number;
}
function smooth(data:Float64Array,w:number,h:number){
  const next=data.slice();
  const box=new Float64Array(9);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const k=y*w+x;
    if(!Number.isFinite(data[k]))continue;
    let n=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const v=data[k+j*w+i];if(Number.isFinite(v))box[n++]=v;
    }
    if(n>=5){
      const sorted=box.subarray(0,n).sort();
      next[k]=sorted[Math.floor((n-1)/2)]/2+sorted[Math.floor(n/2)]/2;
    }
  }
  return next;
}
export function processPlanes(planes:InputPlane[],recipe:Recipe):Result{
  const {width:w,height:h,threshold}=recipe;
  const targets=planes.filter(p=>p.role==='Cible');
  const dark=planes.find(p=>p.role==='Noir maître')?.pixels;
  const flat=planes.find(p=>p.role==='Plage uniforme normalisée')?.pixels;
  const combined=new Float64Array(w*h);
  for(let k=0;k<combined.length;k++){
    const gain=flat?.[k]??1;
    let sum=0,count=0;
    for(const t of targets){
      const signal=(t.pixels[k]-(dark?.[k]??0))/gain;
      if(gain>0&&Number.isFinite(signal)){sum+=signal;count++;}
    }
    combined[k]=count&&Number.isFinite(sum)?sum/count:NaN;
  }
  const pixels=recipe.median?smooth(combined,w,h):combined;
  const sample:number[]=[],step=Math.max(1,Math.floor(pixels.length/100000));
  let missing=0,min=Infinity,max=-Infinity;
  for(let i=0;i<pixels.length;i++){
    const v=pixels[i];
    if(!Number.isFinite(v)){missing++;continue;}
    if(i%step===0)sample.push(v);
    min=Math.min(v,min);max=Math.max(v,max);
  }
  if(!sample.length)throw new Error('Aucun échantillon valide.');
  sample.sort((a,b)=>a-b);
  const median=(sorted:number[])=>sorted[Math.floor((sorted.length-1)/2)]/2+sorted[Math.floor(sorted.length/2)]/2;
  const background=median(sample);
  const deviations=sample.map(v=>Math.abs(v-background)).sort((a,b)=>a-b);
  const noise=1.4826*median(deviations);
  let peakCount=0;
  const peaks:Peak[]=[];
  if(noise>0)for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const k=y*w+x,v=pixels[k];
    if(!(v>background+threshold*noise))continue;
    let peak=true;
    for(let j=-1;j<=1&&peak;j++)for(let i=-1;i<=1;i++)
      if((i||j)&&!(v>pixels[k+j*w+i])){peak=false;break;}
    if(peak){
      peakCount++;
      if(peaks.length<60||v>peaks[peaks.length-1].value){
        peaks.push({x,y,value:v});peaks.sort((a,b)=>b.value-a.value);
        if(peaks.length>60)peaks.pop();
      }
    }
  }
  const low=sample[Math.floor(sample.length*.01)],high=sample[Math.floor(sample.length*.998)];
  return {pixels,peaks,noise,background,min,max,missing,low:low<high?low:min,high:low<high?high:max,peakCount};
}

// Primary FITS arrays only. No extension selection, compressed tiles or implicit WCS guesses.
export interface FrameData {width:number;height:number;pixels:Float64Array;meta:Record<string,string>;axis:number}
export const pixelLimit=4194304;
export function isFits(f:File){return /\.(fits?|fts)$/i.test(f.name);}
function cardValue(raw:string){
  const field=raw.slice(10).trim();
  if(!field.startsWith("'"))return field.split('/')[0].trim();
  return field.match(/^'((?:''|[^'])*)'/)?.[1].replaceAll("''","'").trim()??'';
}
export async function readFits(file:File):Promise<FrameData>{
  if(!file.size||file.size>40*1024*1024||file.size%2880!==0)throw new Error('FITS incomplet ou supérieur à 40 Mio.');
  const data=await file.arrayBuffer();
  const head=new TextDecoder('ascii').decode(data.slice(0,Math.min(2880*80,data.byteLength)));
  const meta:Record<string,string>=Object.create(null);
  let offset=0;
  for(let i=0;i<head.length;i+=80){
    const line=head.slice(i,i+80),key=line.slice(0,8).trim();
    if(!i&&key!=='SIMPLE'||/[^ -~]/.test(line))throw new Error('En-tête FITS invalide.');
    if(key==='END'){offset=Math.ceil((i+80)/2880)*2880;break;}
    if(line.slice(8,10)==='= '&&/^[A-Z0-9_-]+$/.test(key)){
      if(Object.hasOwn(meta,key))throw new Error('Mot-clé FITS ambigu · '+key);
      meta[key]=cardValue(line);
    }
  }
  const val=(name:string,otherwise=NaN)=>meta[name]===undefined?otherwise:Number(meta[name].replace('D','E'));
  const axis=val('NAXIS'),width=val('NAXIS1'),height=axis===1?1:val('NAXIS2'),bits=val('BITPIX');
  const scale=val('BSCALE',1),zero=val('BZERO',0),empty=val('BLANK');
  if(!offset||meta['SIMPLE']!=='T'||![1,2].includes(axis)||!Number.isInteger(width)||!Number.isInteger(height)||
    width<1||height<1||width*height>pixelLimit||![8,16,32,-32,-64].includes(bits)||!Number.isFinite(scale)||!Number.isFinite(zero))
    throw new Error('Tableau primaire 1D ou 2D attendu · 4 194 304 pixels au maximum, BITPIX 8, 16, 32, −32 ou −64.');
  const stride=Math.abs(bits)/8;
  if(offset+stride*width*height>data.byteLength)throw new Error('Données FITS tronquées.');
  const view=new DataView(data,offset);
  const pixels=new Float64Array(width*height);
  for(let i=0;i<pixels.length;i++){
    const pos=i*stride;
    const raw=bits===8?view.getUint8(pos):bits===16?view.getInt16(pos):bits===32?view.getInt32(pos):
      bits===-32?view.getFloat32(pos):view.getFloat64(pos);
    const value=raw*scale+zero;
    pixels[i]=bits>0&&raw===empty||!Number.isFinite(value)?NaN:value;
  }
  return {width,height,pixels,meta,axis};
}

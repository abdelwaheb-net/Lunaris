import { checksum, identifier } from '../../core/workspace';
import { FrameData, isFits, pixelLimit, readFits } from '../lab/fits';
import type { Role } from './pipeline';

export interface Frame extends FrameData {id:string;file:File;digest:string;role:Role;fits:boolean}
async function raster(file:File):Promise<FrameData>{
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>16*1024*1024)throw new Error('Image attendue en JPEG, PNG ou WebP de 16 Mio au maximum.');
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const magic=String.fromCharCode(...bytes);
  if(!(file.type==='image/png'&&magic.startsWith('\x89PNG\r\n\x1a\n')||file.type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216||
    file.type==='image/webp'&&magic.startsWith('RIFF')&&magic.slice(8)==='WEBP'))throw new Error('Signature d’image invalide.');
  const image=await createImageBitmap(file);
  try{
    const {width,height}=image;
    if(width*height>pixelLimit)throw new Error('Image supérieure à 4 194 304 pixels.');
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error();
    ctx.drawImage(image,0,0);
    const data=ctx.getImageData(0,0,width,height).data;
    const pixels=new Float64Array(width*height);
    for(let i=0;i<pixels.length;i++){
      const p=i*4;
      pixels[i]=data[p+3]===255 ? 0.2126*data[p]+0.7152*data[p+1]+0.0722*data[p+2] : NaN;
    }
    return {width,height,pixels,axis:2,meta:{FORMAT:file.type,BUNIT:'Luma sRGB 8 bits',SIZE:String(file.size)}};
  }finally{image.close();}
}
export async function frame(file:File):Promise<Frame>{
  const fits=isFits(file);
  const values=fits?await readFits(file):await raster(file);
  if(values.axis!==2)throw new Error('Un FITS 1D se lit dans AstroData.');
  return {...values,id:identifier(),file,fits,digest:await checksum(file),role:'Cible'};
}

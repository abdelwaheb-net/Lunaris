import { Injectable, signal } from '@angular/core';
import { clamp, projection, Projection, rad } from '../studio/hilal-vision';
import { cloudTexture, paintSky } from '../studio/sky-canvas';
import type { Shot } from './hilal-camera.service';

export interface Meter {histogram:number[];black:number;white:number;level:number}
@Injectable({providedIn:'root'})
export class HilalRenderingService {
  private readonly texture=signal<ImageData|null>(null);
  private fetching=false;
  private clouds?:HTMLCanvasElement;

  private albedo(){
    if(!this.fetching){
      this.fetching=true;
      const image=new Image();
      image.onload=()=>{
        const buffer=document.createElement('canvas');buffer.width=image.width;buffer.height=image.height;
        const g=buffer.getContext('2d');if(!g)return;
        g.drawImage(image,0,0);
        try{this.texture.set(g.getImageData(0,0,buffer.width,buffer.height));}catch{/* use neutral albedo */}
      };
      image.src='atlas/lroc_color_2k.jpg';
    }
    return this.texture();
  }

  // The visible hemisphere is shaded by the real Moon-to-Sun vector. The
  // sub-observer orientation and libration use the same basis as Hilal Studio.
  private disc(g:CanvasRenderingContext2D,shot:Shot,p:Projection,scale:number){
    const {f,effect,shine}=shot;
    const m=p.point(f.azimuth,f.altitude,f.diameter);
    if(!m||Math.abs(m.x-p.w/2)>p.w/2+m.radius*4||Math.abs(m.y-p.h/2)>p.h/2+m.radius*4)return;
    const atlas=this.albedo(),pole=f.pole,prime=f.prime,east=pole.clone().cross(prime);
    const glow=shine ? .064*(1-f.fraction)**3:0;
    const size=Math.min(1050,Math.max(160,Math.ceil(2.1*m.radius)));
    const buffer=document.createElement('canvas');buffer.width=buffer.height=size;
    const ctx=buffer.getContext('2d');if(!ctx)return;
    const image=ctx.createImageData(size,size),data=image.data;
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(i+.5)*2/size-1,y=1-(j+.5)*2/size,z2=1-x*x-y*y;
      if(z2<0)continue;
      const z=Math.sqrt(z2),light=Math.max(0,x*f.source.x+y*f.source.y+z*f.source.z);
      let rock=.75;
      if(atlas&&(light>0||glow>0)){
        const u=.5+Math.atan2(east.x*x+east.y*y+east.z*z,prime.x*x+prime.y*y+prime.z*z)/(2*Math.PI);
        const v=.5-Math.asin(clamp(pole.x*x+pole.y*y+pole.z*z,-1,1))/Math.PI;
        const k=(Math.min(atlas.width-1,Math.floor(u*atlas.width))+Math.min(atlas.height-1,Math.floor(v*atlas.height))*atlas.width)*4;
        rock=.22+atlas.data[k]/238;
      }
      const c=4*(j*size+i),sun=light/(light+z+.0001)*2.55;
      data[c]=255*rock*(sun+glow*.75);data[c+1]=255*rock*(sun*.948+glow*.88);
      data[c+2]=255*rock*(sun*.84+glow);data[c+3]=255;
    }
    ctx.putImageData(image,0,0);
    const [a,b,c,d]=m.transform.slice(7,-1).split(',').map(Number);
    g.save();g.translate(m.x,m.y);g.transform(a,b,c,d,0,0);
    g.globalCompositeOperation='screen';g.globalAlpha=effect.transparency;
    const blur=Math.min(28,effect.blur*scale/2.35);
    if(blur>.25)g.filter='blur('+blur+'px)';
    const angle=shot.aim.roll*rad,duration=shot.visual?0:shot.s.exposure.seconds;
    const dx=(shot.drift?.dx??0)*duration*scale;
    const dy=(shot.drift?.dy??0)*duration*scale*shot.optics.pitchY/shot.optics.pitchX;
    const u=dx*Math.cos(angle)+dy*Math.sin(angle),v=dy*Math.cos(angle)-dx*Math.sin(angle);
    const pixels=Math.hypot(u,v),limit=Math.min(1,220/Math.max(pixels,.001));
    const determinant=a*d-b*c;
    const tx=determinant?(d*u-c*v)*limit/determinant:0,ty=determinant?(a*v-b*u)*limit/determinant:0;
    const samples=Math.min(32,Math.ceil(pixels)+1);
    g.globalAlpha=effect.transparency/samples;
    for(let j=0;j<samples;j++){
      const offset=samples===1?0:j/(samples-1)-.5;
      g.drawImage(buffer,-m.radius+offset*tx,-m.radius+offset*ty,m.radius*2,m.radius*2);
    }
    g.restore();
  }

  private mask(ctx:CanvasRenderingContext2D,p:Projection,shot:Shot){
    const profile=shot.profile;
    ctx.save();
    const ground=ctx.createLinearGradient(0,0,0,p.h);
    ground.addColorStop(0,'#304457');ground.addColorStop(1,'#030711');
    ctx.fillStyle=ground;
    if(!profile?.highest){
      ctx.fillRect(0,clamp(p.horizon,0,p.h),p.w,p.h);
    }else{
      // Sample the silhouette at the same azimuth step as the DEM.
      for(let i=0;i<360;i++){
        const ray=profile.rays[i],top=ray.peak?.angle??0;
        const a=p.point(i-.5,top,0),b=p.point(i+.5,top,0);
        if(!a||!b||b.x<0||a.x>p.w)continue;
        ctx.beginPath();ctx.moveTo(a.x-.45,a.y);ctx.lineTo(b.x+.45,b.y);
        ctx.lineTo(b.x+.45,p.h);ctx.lineTo(a.x-.45,p.h);ctx.fill();
      }
    }
    if(profile?.enabled)for(const obj of profile.objects){
      if(obj.angle===null)continue;
      ctx.fillStyle='#17171d';
      const n=Math.ceil(obj.width);
      for(let j=0;j<n;j++){
        const az=obj.azimuth-obj.width/2+obj.width*j/n;
        const a=p.point(az,obj.angle,0),b=p.point(az+obj.width/n,obj.angle,0);
        if(!a||!b)continue;
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        ctx.lineTo(b.x,p.h);ctx.lineTo(a.x,p.h);ctx.fill();
      }
    }
    ctx.restore();
  }

  draw(canvas:HTMLCanvasElement,shot:Shot,small:boolean):Meter|null{
    const {f,optics:o,visualFrame:v,s,effect:e}=shot;
    const longest=small?420:s.look===4?1440:1024;
    const factor=longest/Math.max(o.width,o.height);
    const w=Math.max(1,Math.round(o.width*factor)),h=Math.max(1,Math.round(o.height*factor));
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    const g=canvas.getContext('2d',{willReadFrequently:true});if(!g)return null;
    const size=Math.hypot(w,h),focal=w/(2*Math.tan(shot.field*rad/2));
    const p=projection(f,size,size,2*Math.atan(size/(2*focal))/rad,0,v.az,v.alt);
    this.clouds??=cloudTexture();
    g.save();g.translate(w/2,h/2);g.rotate(v.roll*rad);g.translate(-size/2,-size/2);
    paintSky(g,p,f,{...shot.air,mist:e.haze*100},this.clouds,false);
    this.disc(g,shot,p,focal/o.focal*o.pitchX);
    this.mask(g,p,shot);
    g.restore();
    const x=s.exposure;
    const gain=shot.visual?1:e.gain,temp=shot.visual?0:Math.log2(x.kelvin/5200);
    const balance=[gain*2**(.32*temp),gain,gain*2**(-.45*temp)];
    const image=g.getImageData(0,0,w,h),data=image.data;
    const bins=Array<number>(48).fill(0);
    let black=0,white=0,sum=0,weight=0,seed=2579;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const k=4*(j*w+i);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=shot.visual?0:e.grain*((seed>>>16)/65535+(seed&65535)/65535-1);
      for(let n=0;n<3;n++)data[k+n]=data[k+n]*balance[n]+noise;
      const y=(data[k]*.213+data[k+1]*.715+data[k+2]*.072);
      const r=((i+.5)/w-.5)**2+((j+.5)/h-.5)**2;
      const q=x.meter===2?(r<.003?1:0):x.meter===1?1/(.04+r):1;
      weight+=q;sum+=y*q;
      bins[Math.min(47,Math.floor(y*48/256))]++;
      if(Math.max(data[k],data[k+1],data[k+2])===255)white++;
      if(y<2)black++;
    }
    g.putImageData(image,0,0);
    const peak=Math.log1p(Math.max(...bins));
    return {histogram:bins.map(b=>100*Math.log1p(b)/peak),level:sum/Math.max(1,weight)/2.55,
      white:white*100/(w*h),black:black*100/(w*h)};
  }
}

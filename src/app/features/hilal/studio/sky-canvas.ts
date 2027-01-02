import { LunarFrame } from '../simulation';
import { Air, clamp, Projection, rad, wrap } from './hilal-vision';

type Color=[number,number,number];
const blend=(a:Color,b:Color,k:number)=>a.map((v,i)=>v+(b[i]-v)*clamp(k)) as Color;
const rgba=(c:Color,a=1)=>'rgba('+c.map(v=>Math.round(clamp(v,0,255))).join(',')+','+clamp(a)+')';

// Stable, multi-scale noise for the illustrated sky. This is a graphic layer,
// independent of both the hourly weather feed and the model classifications.
export function cloudTexture(){
  const result=document.createElement('canvas');
  result.width=768;result.height=320;
  const ctx=result.getContext('2d')!;
  let seed=375;
  for(let octave=0;octave<6;octave++){
    const noise=document.createElement('canvas');
    noise.width=6<<octave;noise.height=6<<octave;
    const g=noise.getContext('2d')!;
    const data=g.createImageData(noise.width,noise.height);
    for(let i=0;i<data.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data.data[i]=data.data[i+1]=data.data[i+2]=240;
      data.data[i+3]=(seed>>>24);
    }
    g.putImageData(data,0,0);
    ctx.globalAlpha=.78*Math.pow(.57,octave);
    ctx.drawImage(noise,0,0,result.width,result.height);
  }
  ctx.globalAlpha=1;
  const pixels=ctx.getImageData(0,0,result.width,result.height);
  for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=255*clamp((pixels.data[i]-113)/94);
  ctx.putImageData(pixels,0,0);
  return result;
}

export function paintSky(ctx:CanvasRenderingContext2D,p:Projection,frame:LunarFrame,air:Air,clouds:HTMLCanvasElement,seaLevel=true){
  const {w,h,f,horizon,sun}=p;
  const solar=frame.solarAltitude;
  const day=clamp((solar+12)/20);
  const dusk=Math.exp(-(((solar+2)/7)**2));
  const haze=air.mist/100,dust=air.dust/100,glow=air.glow/100;
  const ambient=air.pollution/100;
  const clarity=air.transparency/100;
  const azGap=(wrap(frame.solarAzimuth-p.az+180)-180)*rad;
  const west=clamp(Math.cos(azGap));
  const warm=dusk*(.16+.84*west)*glow;
  const blue=blend([3,9,28],[55,141,213],day);
  const high=blend(blue,[71,63,109],warm*.73);
  const edge=blend(blend([11,23,54],[200,225,241],day),[255,136,74],warm*1.55);
  const mist=blend([71,77,104],[238,217,196],day);
  const gradient=ctx.createLinearGradient(0,0,0,h);
  for(let i=0;i<=48;i++){
    const altitude=Math.max(0,(p.elevation+Math.atan((h/2-i*h/48)/f))/rad);
    const low=Math.exp(-altitude/12);
    let color=blend(high,edge,low);
    color=blend(color,[255,203,148],warm*Math.exp(-altitude/3));
    color=blend(color,[255,160,77],ambient*low*(1-day)*.65);
    color=blend(color,mist,(1-clarity)*.66+haze*(.21+.74*low));
    color=blend(color,[173,122,83],dust*(.35+.48*low)*(.3+.7*day));
    gradient.addColorStop(i/48,rgba(color.map(v=>v*(.35+air.sky*.013)) as Color));
  }
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,clamp(horizon,0,h));ctx.clip();
  if(sun&&solar>-16){
    ctx.globalAlpha=clarity*Math.exp(-dust-haze);
    const radius=f*Math.tan(24*rad);
    const halo=ctx.createRadialGradient(sun.x,sun.y,0,sun.x,sun.y,radius);
    halo.addColorStop(0,rgba([255,238,178],.78*day+.8*warm));
    halo.addColorStop(.16,rgba([255,191,104],.34*day+.58*warm));
    halo.addColorStop(1,'#ffd89800');
    ctx.globalCompositeOperation='screen';
    ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='source-over';
    if(sun.y-sun.radius<horizon){
      ctx.shadowBlur=18;ctx.shadowColor='#fff3a4';
      ctx.fillStyle=rgba(blend([255,202,107],[255,255,244],clamp(solar/5)));
      ctx.beginPath();ctx.arc(sun.x,sun.y,sun.radius,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
  // A level, synthetic sea horizon avoids implying that local terrain is known.
  if(seaLevel&&horizon<h){
    const y=Math.max(0,horizon);
    const sea=ctx.createLinearGradient(0,y,0,h);
    sea.addColorStop(0,rgba(blend([8,17,36],edge,.24)));
    sea.addColorStop(.22,rgba(blend([5,14,31],high,.31)));
    sea.addColorStop(1,'#040a16');
    ctx.fillStyle=sea;ctx.fillRect(0,y,w,h-y);
    ctx.fillStyle=rgba(edge,.44);ctx.fillRect(0,y,w,1);
    for(let i=1;i<460;i++){
      const x=(i*17.391%1)*w;
      const depth=(i*11.1271%1)**1.7;
      const glint=sun?Math.exp(-(((x-sun.x)/(.01*w+.14*depth*w))**2))*warm:0;
      ctx.fillStyle=rgba([255,200,142],.022+glint*.9);
      ctx.fillRect(x,y+(h-y)*depth,2+depth*22,.5+depth);
    }
  }
  ctx.save();
  ctx.globalAlpha=air.cloud/100*(.36+.54*day);
  ctx.drawImage(clouds,0,0,w,h);
  ctx.fillStyle=rgba(mist,air.cloud/100*.5);
  ctx.fillRect(0,0,w,h);ctx.restore();
}

export function drawGrid(ctx:CanvasRenderingContext2D,p:Projection,frame:LunarFrame,
  compass:(n:number)=>string,angle:(n:number)=>string,label:string){
  const {w,h,horizon,moon}=p;
  ctx.clearRect(0,0,w,h);
  ctx.save();ctx.fillStyle='#f2f7ff';ctx.strokeStyle='#ffffff80';ctx.lineWidth=1;
  ctx.shadowColor='#091020';ctx.shadowBlur=4;ctx.textAlign='center';ctx.font='12px system-ui';
  if(!p.round&&!p.photo){
    const y=clamp(horizon,54,h-20);
    for(let az=0;az<360;az+=5){
      const tick=p.point(az,0,0);
      if(!tick||tick.x<0||tick.x>w)continue;
      const major=az%15===0;
      ctx.fillRect(tick.x,y,1,major?9:4);
      if(major)ctx.fillText(az%45===0?compass(az)+' '+angle(az):angle(az),tick.x,y+23);
    }
    if(moon&&frame.altitude+frame.diameter/120>0){
      const r=Math.max(9,moon.radius+5);
      ctx.beginPath();ctx.arc(moon.x,moon.y,r,0,Math.PI*2);ctx.stroke();
      ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(moon.x,moon.y+r);ctx.lineTo(moon.x,horizon);ctx.stroke();
      ctx.fillText(label+'  '+angle(frame.altitude),clamp(moon.x,65,w-65),moon.y-r-9);
    }
  }else if(p.photo){
    ctx.strokeStyle='#ffffff50';
    for(const k of [-1,1]){
      ctx.beginPath();ctx.moveTo(w/2+k*p.width/6,0);ctx.lineTo(w/2+k*p.width/6,h);
      ctx.moveTo(0,h/2+k*p.height/6);ctx.lineTo(w,h/2+k*p.height/6);ctx.stroke();
    }
  }
  ctx.restore();
}

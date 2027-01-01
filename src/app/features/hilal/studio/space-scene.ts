import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Body, KM_PER_AU, Rotation_EQJ_EQD } from 'astronomy-engine';
import { radii } from '../../../core/body-facts';
import { Location } from '../../../models/astronomy.models';
import { LunarFrame } from '../simulation';
import { geocentric } from '../crescent';

export const layers=['Rotation axis','Equator','Meridians','Lunar orbit','Light rays','Reference lines','Observing site'] as const;
export type Layer=typeof layers[number];
export type Focus='system'|'earth'|'moon'|'site'|'sun';
export interface SceneData {
  frame:LunarFrame;
  site:Location;
  scientific:boolean;
  visible:Record<Layer,boolean>;
  names:string[];
}

const earthRadius=radii['Terre'], rad=Math.PI/180;
const origin=new T.Vector3();
const up=new T.Vector3(0,1,0);
// Equator of date -> right-handed Three.js. +X is the equinox, +Y north,
// -Z is RA 6 h. SphereGeometry puts the centre texel at +X, east towards -Z.
const world=(p:T.Vector3)=>new T.Vector3(p.x,p.z,-p.y);
const unit=(a:number)=>new T.Vector3(Math.cos(a),0,-Math.sin(a));

function globe(earth:boolean){
  const material=new T.ShaderMaterial({
    uniforms:{
      surface:{value:null as T.Texture|null},mapped:{value:false},
      light:{value:new T.Vector3()},terrestrial:{value:earth}
    },
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 tex;
      varying vec3 n,eye,source;
      uniform vec3 light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        tex=uv;
        n=normalMatrix*normal;
        eye=-p.xyz;
        source=mat3(viewMatrix)*light;
        gl_Position=projectionMatrix*p;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying vec2 tex;
      varying vec3 n,eye,source;
      uniform sampler2D surface;
      uniform bool mapped,terrestrial;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 normal=normalize(n);
        float day=max(0.,dot(normal,normalize(source)));
        float mu=clamp(dot(normal,normalize(eye)),0.,1.);
        vec3 base=mapped?texture2D(surface,tex).rgb:(terrestrial?vec3(.03,.14,.31):vec3(.58));
        vec3 color;
        if(terrestrial){
          float rim=pow(1.-mu,3.);
          color=base*(vec3(.034,.06,.105)+1.42*pow(day,.72))
            +vec3(.06,.36,.84)*rim*(.26+day);
        } else {
          color=base*(vec3(.016,.022,.036)+vec3(1.,.95,.87)*2.45*day/(day+mu+.0005));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  return new T.Mesh(new T.SphereGeometry(1,128,80),material);
}

function line(points:T.Vector3[],color:number,opacity=.75){
  return new T.Line(new T.BufferGeometry().setFromPoints(points),
    new T.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false}));
}

const circle=Array.from({length:181},(_,i)=>unit(i*2*rad).multiplyScalar(1.004));
function glow(){
  const c=document.createElement('canvas');
  c.width=c.height=256;
  const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(128,128,0,128,128,128);
  for(const [at,color] of [[0,'#fffcde'],[.24,'#ffdd86ef'],[.32,'#ffae3960'],[.56,'#ff802521'],[1,'#fe6c1400']] as const)
    g.addColorStop(at,color);
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,depthWrite:false}));
  halo.scale.setScalar(8);
  return halo;
}

// Cesium's bundled Natural Earth II is geographic (TMS, southern row first).
// Assemble only once and keep the 2:1 texture off the animation path.
async function earthMap(){
  const image=document.createElement('canvas');
  image.width=2048;image.height=1024;
  const ctx=image.getContext('2d')!;
  await Promise.all(Array.from({length:32},async(_,i)=>{
    const x=i%8,y=Math.floor(i/8),tile=new Image();
    tile.src='cesium/Assets/Textures/NaturalEarthII/2/'+x+'/'+(3-y)+'.jpg';
    await tile.decode();
    ctx.drawImage(tile,x*256,y*256,256,256);
  }));
  return new T.CanvasTexture(image);
}

export class SpaceScene {
  private readonly scene=new T.Scene();
  private readonly camera=new T.PerspectiveCamera(36,1,.002,60000);
  private readonly renderer:T.WebGLRenderer;
  private readonly controls:OrbitControls;
  private readonly earth=globe(true);
  private readonly moon=globe(false);
  private readonly sun=new T.Mesh(new T.SphereGeometry(1,64,40),new T.MeshBasicMaterial({color:0xffedb9}));
  private readonly halo=glow();
  private readonly axis=line([up.clone().multiplyScalar(-1.42),up.clone().multiplyScalar(1.42)],0xb3cfff);
  private readonly equator=line(circle,0x7bf6fa);
  private readonly meridians=new T.Group();
  private readonly observer=new T.Mesh(new T.SphereGeometry(.037,20,12),new T.MeshBasicMaterial({color:0xffb43f}));
  private readonly orbit=line(Array.from({length:121},()=>origin),0x6997dc,.46);
  private orbitStart?:number;
  private readonly guides=new T.Group();
  private readonly rays=new T.Group();
  private readonly earthMoon=line([origin,origin],0x9ddfff);
  private readonly earthSun=line([origin,origin],0xffcb77);
  private readonly arc=line(Array.from({length:65},()=>origin),0xb49aff,1);
  private readonly overlay:CanvasRenderingContext2D;
  private readonly resize:ResizeObserver;
  private readonly textures:T.Texture[]=[];
  private data?:SceneData;
  private focus:Focus='system';
  private width=1;
  private height=1;
  private closed=false;

  constructor(private readonly canvas:HTMLCanvasElement,labels:HTMLCanvasElement,failed:()=>void){
    this.overlay=labels.getContext('2d')!;
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,logarithmicDepthBuffer:true});
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.minDistance=.32;
    this.controls.maxDistance=200000;
    this.controls.zoomSpeed=1.15;
    this.controls.addEventListener('change',this.draw);
    canvas.addEventListener('webglcontextlost',failed,{once:true});
    this.scene.add(this.earth,this.moon,this.sun,this.rays,this.guides,this.orbit);
    this.sun.add(this.halo);
    this.earth.add(this.axis,this.equator,this.meridians,this.observer);
    this.guides.add(this.earthMoon,this.earthSun,this.arc);
    for(let i=0;i<6;i++){
      const meridian=line(circle,0x93caff,.35);
      meridian.rotation.order='YXZ';
      meridian.rotation.x=Math.PI/2;meridian.rotation.y=i*Math.PI/6;
      this.meridians.add(meridian);
    }
    for(const offset of [-1.35,-.67,0,.67,1.35]){
      const ray=line([origin,new T.Vector3(-1,0,0)],0xffcc75,.44);
      ray.position.y=offset;
      const arrow=new T.Mesh(new T.ConeGeometry(.045,.17,12),new T.MeshBasicMaterial({color:0xffc272}));
      arrow.rotation.z=Math.PI/2;
      arrow.position.x=-.72;
      ray.add(arrow);
      this.rays.add(ray);
    }
    const attach=(body:ReturnType<typeof globe>,texture:T.Texture)=>{
      if(this.closed){texture.dispose();return;}
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=T.RepeatWrapping;
      texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
      this.textures.push(texture);
      body.material.uniforms['surface'].value=texture;
      body.material.uniforms['mapped'].value=true;
      this.draw();
    };
    void earthMap().then(texture=>attach(this.earth,texture)).catch(()=>{if(!this.closed)failed();});
    new T.TextureLoader().load('atlas/lroc_color_2k.jpg',t=>attach(this.moon,t));
    this.resize=new ResizeObserver(()=>this.layout());
    this.resize.observe(canvas);
    this.layout();
  }

  private layout(){
    const ratio=Math.min(2,window.devicePixelRatio||1);
    this.width=Math.max(1,this.canvas.clientWidth);
    this.height=Math.max(1,this.canvas.clientHeight);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width,this.height,false);
    this.overlay.canvas.width=this.width*ratio;
    this.overlay.canvas.height=this.height*ratio;
    this.overlay.setTransform(ratio,0,0,ratio,0,0);
    this.camera.aspect=this.width/this.height;
    this.camera.updateProjectionMatrix();
    if(this.data)this.look(this.focus);
  }

  update(d:SceneData){
    const {space:s}=d.frame,precise=d.scientific,v=d.visible;
    const reset=!this.data||this.data.scientific!==precise||this.data.site!==d.site;
    const old=this.pivot(this.focus);
    this.data=d;
    const m=world(s.moon),sun=world(s.sun);
    this.earth.rotation.y=s.spin;
    const lat=d.site.latitude*rad;
    this.observer.position.copy(unit(d.site.longitude*rad)).multiplyScalar(Math.cos(lat));
    this.observer.position.y=Math.sin(lat);this.observer.position.multiplyScalar(1.014);
    this.earth.material.uniforms['light'].value=sun.clone().normalize();
    this.moon.material.uniforms['light'].value=sun.clone().sub(m).normalize();
    const lunarScale=precise?1/earthRadius:4.3/384400;
    this.moon.position.copy(m).multiplyScalar(lunarScale);
    this.orbit.visible=v['Lunar orbit']&&!!d.frame.cycle;
    this.orbit.scale.setScalar(lunarScale);
    if(this.orbit.visible&&d.frame.cycle&&this.orbitStart!==d.frame.cycle[0]){
      const [start,end]=d.frame.cycle;
      const rotation=Rotation_EQJ_EQD(new Date(d.frame.time));
      try{
        const samples=Array.from({length:121},(_,i)=>{
          const date=new Date(start+(end-start)*i/120);
          const {x,y,z}=geocentric(Body.Moon,date,rotation).ofDate;
          return world(new T.Vector3(x,y,z)).multiplyScalar(KM_PER_AU);
        });
        this.orbit.geometry.setFromPoints(samples);
        this.orbit.geometry.computeBoundingSphere();
        this.orbitStart=start;
      }catch{this.orbit.visible=false;}
    }
    this.moon.scale.setScalar(precise?radii['Lune']/earthRadius:.54);
    const prime=world(s.prime),pole=world(s.pole);
    this.moon.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(prime,pole,prime.clone().cross(pole)));
    this.sun.position.copy(sun).multiplyScalar(precise?1/earthRadius:9/KM_PER_AU);
    this.sun.scale.setScalar(precise?radii['Soleil']/earthRadius:1.24);

    this.axis.visible=v['Rotation axis'];this.equator.visible=v['Equator'];
    this.meridians.visible=v['Meridians'];this.observer.visible=v['Observing site'];
    this.rays.visible=v['Light rays'];this.guides.visible=v['Reference lines'];
    this.earthMoon.geometry.setFromPoints([origin,this.moon.position]);
    this.earthSun.geometry.setFromPoints([origin,this.sun.position]);
    const a=sun.normalize(),b=m.normalize(),axis=a.clone().cross(b).normalize();
    const angle=d.frame.geoElongation*rad;
    this.arc.geometry.setFromPoints(Array.from({length:65},(_,i)=>
      a.clone().applyAxisAngle(axis,angle*i/64).multiplyScalar(precise?13:2.35)));
    for(const guide of [this.earthSun,this.earthMoon,this.arc])guide.frustumCulled=false;
    this.rays.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),a);
    this.rays.position.copy(a).multiplyScalar(precise?46:7.6);
    // Arrows are short local samples, even for a Sun thousands of radii away.
    for(const ray of this.rays.children){
      const length=precise?43:6;
      (ray as T.Line).geometry.setFromPoints([origin,new T.Vector3(-length,0,0)]);
      ray.frustumCulled=false;
      ray.children[0].position.x=-length*.72;
    }
    if(reset)this.look(this.focus);
    else{
      const shift=this.pivot(this.focus).sub(old);
      this.camera.position.add(shift);this.controls.target.add(shift);
      this.controls.update();this.draw();
    }
  }

  private pivot(focus:Focus){
    if(focus==='moon')return this.moon.position.clone();
    if(focus==='sun')return this.sun.position.clone().multiplyScalar(.5);
    if(focus==='system'){
      if(this.data?.scientific)return this.moon.position.clone().multiplyScalar(.49);
      const bounds=new T.Box3().expandByPoint(origin).expandByPoint(this.moon.position).expandByPoint(this.sun.position);
      return bounds.getCenter(new T.Vector3());
    }
    return origin.clone();
  }

  look(focus:Focus){
    if(!this.data)return;
    this.focus=focus;
    const center=this.pivot(focus),wide=focus==='system'||focus==='sun';
    const along=(this.data.scientific&&focus==='system'?this.moon:this.sun).position.clone().normalize();
    const cameraDir=along.clone().cross(up).normalize().addScaledVector(up,.62).normalize();
    let radius=1.46;
    if(wide){
      const bodies=this.data.scientific&&focus==='system'?[this.earth,this.moon]:[this.earth,this.moon,this.sun];
      radius=Math.max(...bodies.map(obj=>obj.position.distanceTo(center)+obj.scale.x))*1.12;
    }else if(focus==='moon'){
      cameraDir.copy(this.moon.position).negate().normalize();
      radius=this.moon.scale.x*1.28;
    }else if(focus==='site'){
      cameraDir.copy(this.observer.position).applyQuaternion(this.earth.quaternion).normalize();
    }
    const distance=radius/(Math.sin(this.camera.fov*rad/2)*Math.min(1,this.camera.aspect));
    this.controls.target.copy(center);
    this.controls.minDistance=focus==='moon'?this.moon.scale.x*1.06:1.08;
    this.camera.position.copy(center).addScaledVector(cameraDir,distance);
    this.controls.update();this.draw();
  }

  zoom(factor:number){
    this.camera.position.sub(this.controls.target).multiplyScalar(factor).add(this.controls.target);
    this.controls.update();
  }

  private readonly draw=()=>{
    if(!this.data||this.closed)return;
    const camera=this.camera,w=this.width,h=this.height,ctx=this.overlay;
    camera.far=Math.max(60000,camera.position.length()+30000);
    camera.updateProjectionMatrix();
    this.renderer.render(this.scene,camera);
    ctx.clearRect(0,0,w,h);
    const names=this.data.names;
    const tag=(p:T.Vector3,text:string,color:string,offset:number)=>{
      const pt=p.clone().project(camera);
      if(Math.abs(pt.z)>1||Math.abs(pt.x)>1||Math.abs(pt.y)>1)return;
      const x=(1+pt.x)*w/2,y=(1-pt.y)*h/2;
      ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      const size=Math.min(w-12,ctx.measureText(text).width+18,170);
      const tx=T.MathUtils.clamp(x,size/2+4,w-size/2-4),ty=T.MathUtils.clamp(y+offset,16,h-16);
      ctx.strokeStyle=color;ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(x,y+Math.sign(offset)*Math.max(6,Math.abs(offset)-24));
      ctx.lineTo(tx,ty);ctx.stroke();
      ctx.fillStyle='#071226eb';ctx.beginPath();ctx.roundRect(tx-size/2,ty-12,size,24,7);ctx.fill();
      ctx.fillStyle=color;ctx.fillText(text,tx,ty,size-12);
    };
    const bodyTag=(body:T.Mesh,name:string,color:string,sign:number)=>{
      const px=h*body.scale.x/(2*Math.tan(camera.fov*rad/2)*camera.position.distanceTo(body.position));
      if(px>h*.31)return;
      if(px<2){
        const pt=body.position.clone().project(camera);
        if(Math.abs(pt.z)<=1){
          ctx.strokeStyle=color;ctx.beginPath();ctx.arc((1+pt.x)*w/2,(1-pt.y)*h/2,4,0,Math.PI*2);ctx.stroke();
        }
      }
      tag(body.position,name,color,sign*(px+24));
    };
    if(this.guides.visible){
      bodyTag(this.earth,names[0],'#8bdeff',1);
      bodyTag(this.moon,names[1],'#e4edff',-1);
      bodyTag(this.sun,names[2],'#ffd694',1);
      if(this.data.scientific&&this.focus==='system')
        tag(this.sun.position.clone().setLength(19),'☉ '+names[2],'#ffd694',28);
    }
    if(this.observer.visible&&this.focus!=='sun'){
      const p=this.observer.getWorldPosition(new T.Vector3());
      if(p.dot(camera.position)>1)tag(p,this.data.site.city,'#ffd082',-42);
    }
  };

  dispose(){
    this.closed=true;this.resize.disconnect();this.controls.dispose();
    this.scene.traverse(node=>{
      if(node instanceof T.Mesh||node instanceof T.Line||node instanceof T.Sprite){
        node.geometry.dispose();node.material.dispose();
      }
    });
    this.halo.material.map?.dispose();
    this.textures.forEach(t=>t.dispose());
    this.renderer.dispose();
  }
}

import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Frame, palette } from './frame';

export class CosmicScene{
  private readonly renderer:T.WebGLRenderer;
  private readonly camera=new T.PerspectiveCamera(47,1,.01,150);
  private readonly scene=new T.Scene();
  private readonly controls:OrbitControls;
  private readonly cloud=new T.Group();
  private readonly resize:ResizeObserver;
  private readonly ray=new T.Raycaster();
  private closed=false;
  private readonly paint=()=>{if(!this.closed)this.renderer.render(this.scene,this.camera);};
  constructor(private canvas:HTMLCanvasElement,private select:(index:number)=>void){
    const renderer=this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
    this.camera.position.set(.65,-1.65,3);
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.minDistance=.08;this.controls.maxDistance=12;
    this.controls.addEventListener('change',this.paint);this.controls.saveState();
    this.scene.add(this.cloud);
    for(const [g,color] of palette.entries()){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6000*3),3));
      geometry.setDrawRange(0,0);
      const points=new T.Points(geometry,new T.PointsMaterial({color,size:(g===2||g===3) ? .038 : .017,transparent:true,opacity:.93,
        sizeAttenuation:true,depthWrite:false,blending:T.AdditiveBlending}));
      points.frustumCulled=false;this.cloud.add(points);
    }
    this.resize=new ResizeObserver(()=>{
      if(renderer.xr.isPresenting||!canvas.clientWidth||!canvas.clientHeight)return;
      renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);this.camera.aspect=canvas.clientWidth/canvas.clientHeight;
      this.camera.updateProjectionMatrix();this.paint();
    });
    this.resize.observe(canvas);canvas.addEventListener('click',this.pick);this.controls.update();
  }
  private readonly pick=(e:MouseEvent)=>{
    const box=this.canvas.getBoundingClientRect();
    this.ray.params.Points.threshold=.028;
    this.ray.setFromCamera(new T.Vector2((e.clientX-box.left)*2/box.width-1,1-(e.clientY-box.top)*2/box.height),this.camera);
    const hit=this.ray.intersectObjects(this.cloud.children,false)[0];
    if(hit&&hit.index!==undefined){
      const index=hit.object.userData['index']?.[hit.index];
      if(Number.isInteger(index))this.select(index);
    }
  };
  draw(frame:Frame){
    for(const [g,child] of this.cloud.children.entries()){
      const obj=child as T.Points;
      const ids:number[]=[],pos=obj.geometry.getAttribute('position');
      frame.points.forEach((p,i)=>{
        if(p.group!==g)return;
        pos.setXYZ(ids.length,p.x/frame.scale,p.y/frame.scale,p.z/frame.scale);ids.push(i);
      });
      pos.needsUpdate=true;obj.geometry.setDrawRange(0,ids.length);obj.geometry.boundingSphere=null;
      obj.userData['index']=ids;
    }
    this.paint();
  }
  reset(){this.controls.reset();this.controls.update();this.paint();}
  async enter(){
    if(!navigator.xr||this.closed)return;
    const session=await navigator.xr.requestSession('immersive-vr');
    if(this.closed){await session.end();return;}
    const r=this.renderer;r.xr.enabled=true;
    session.addEventListener('end',()=>{
      if(this.closed)return;
      r.setAnimationLoop(null);r.xr.enabled=false;this.cloud.position.set(0,0,0);this.reset();
    },{once:true});
    try{this.cloud.position.set(0,1.35,-3);await r.xr.setSession(session);if(!this.closed)r.setAnimationLoop(this.paint);}
    catch(e){await session.end();throw e;}
  }
  destroy(){
    this.closed=true;this.canvas.removeEventListener('click',this.pick);this.resize.disconnect();
    this.renderer.setAnimationLoop(null);void this.renderer.xr.getSession()?.end().catch(()=>{});
    this.controls.dispose();
    for(const child of this.cloud.children){
      const obj=child as T.Points;obj.geometry.dispose();
      for(const m of Array.isArray(obj.material)?obj.material:[obj.material])m.dispose();
    }
    this.renderer.dispose();
  }
}

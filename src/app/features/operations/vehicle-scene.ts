import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface Layout {type:string;orbit:boolean;spread:boolean;inclination:number;height:number;module:number}
const ceramic=0xd6e7ed,metal=0x65798e,foil=0xecad54;
function spacecraft(options:Layout){
  const root=new T.Group();
  const part=(g:T.BufferGeometry,color:number,x:number,y:number,z:number,tag:number)=>{
    const active=options.module===tag;
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.47,metalness:.5,
      emissive:active?0x146482:0x000000,emissiveIntensity:active ? .75:0}));
    mesh.position.set(x,y,z);root.add(mesh);return mesh;
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,t:number)=>part(new T.BoxGeometry(w,h,d),c,x,y,z,t);
  const tube=(y:number,top:number,base:number,length:number,c:number,t:number)=>part(new T.CylinderGeometry(top,base,length,48),c,0,y,0,t);
  const gap=options.spread ? .55:0;
  const station=options.type==='Station';
  if(station){
    tube(0,.46,.46,3.8,ceramic,0);
    for(const y of [-1.8,-1.25,-.68,.68,1.25,1.8])tube(y,.49,.49,.09,metal,0);
    for(const side of [-1,1]){
      part(new T.CylinderGeometry(.33,.33,1.6,32),foil,side*(1+gap),0,0,2).rotation.z=Math.PI/2;
      part(new T.CylinderGeometry(.37,.37,.08,32),ceramic,side*(1.8+gap),0,0,2).rotation.z=Math.PI/2;
    }
  }else if(options.type==='Véhicule'){
    tube(-.2,.72,.72,1.65,ceramic,0);
    tube(1.12+gap,.28,.78,.95,foil,2);tube(1.66+gap,.26,.26,.13,metal,2);
    tube(-1.3-gap,.26,.51,.6,metal,0);
  }else{
    box(0,0,0,1.4,1.28,1.12,foil,0);box(0,0,.58,1.15,1,.08,ceramic,0);
    tube(.9+gap,.34,.42,.65,metal,2);tube(1.24+gap,.35,.35,.07,0x173955,2);
    box(0,-.7,0,1.3,.14,1.14,ceramic,0);
  }
  for(const side of [-1,1]){
    const y=station?-.92:0;
    box(side*1.17,y,0,1.4,.08,.08,metal,1);
    const center=side*(2.22+gap);
    box(center,y,0,2.1,1.32,.055,ceramic,1);
    for(let a=0;a<8;a++)for(let b=0;b<4;b++)
      box(center+(a-3.5)*.255,y+(b-1.5)*.32,.035,.238,.3,.026,(a+b)%2?0x2354a8:0x132f78,1);
  }
  return root;
}
function dispose(root:T.Object3D){
  root.traverse(n=>{
    if(n instanceof T.Mesh||n instanceof T.Line){
      n.geometry.dispose();
      for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();
    }
  });
  root.clear();
}
export class VehicleScene{
  private readonly renderer:T.WebGLRenderer;
  private readonly camera=new T.PerspectiveCamera(45,1,.02,250);
  private readonly scene=new T.Scene();
  private readonly contents=new T.Group();
  private readonly track=new T.Group();
  private readonly controls:OrbitControls;
  private readonly resize:ResizeObserver;
  private closed=false;
  private orbit=false;
  private readonly paint=()=>{if(!this.closed)this.renderer.render(this.scene,this.camera);};
  constructor(canvas:HTMLCanvasElement){
    const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    r.setPixelRatio(Math.min(2,devicePixelRatio));
    this.camera.position.set(4,3,8);
    this.controls=new OrbitControls(this.camera,canvas);
    this.controls.minDistance=1.1;this.controls.maxDistance=22;
    this.controls.addEventListener('change',this.paint);
    this.controls.saveState();
    const sun=new T.DirectionalLight(0xffebd4,3.6);sun.position.set(5,6,3);
    const rim=new T.DirectionalLight(0x739fff,3);rim.position.set(-4,1,-4);
    this.scene.add(this.contents,sun,rim,new T.HemisphereLight(0xd0e3ff,0x596489,1.45));
    this.resize=new ResizeObserver(()=>{
      if(!canvas.clientWidth||!canvas.clientHeight||r.xr.isPresenting)return;
      r.setSize(canvas.clientWidth,canvas.clientHeight,false);
      this.camera.aspect=canvas.clientWidth/canvas.clientHeight;this.camera.updateProjectionMatrix();this.paint();
    });
    this.resize.observe(canvas);this.controls.update();
  }
  reset(){this.controls.reset();this.controls.update();this.paint();}
  layout(options:Layout){
    dispose(this.contents);this.track.clear();this.orbit=options.orbit;
    const ship=spacecraft(options);
    if(this.orbit){
      const earth=3*6378.137/(6378.137+options.height);
      this.contents.add(new T.Mesh(new T.SphereGeometry(earth,64,36),new T.MeshStandardMaterial({color:0x164672})),
        new T.Mesh(new T.SphereGeometry(earth*1.002,32,18),new T.MeshBasicMaterial({color:0x74bbff,wireframe:true,transparent:true,opacity:.18})));
      const ring=Array.from({length:181},(_,i)=>new T.Vector3(3*Math.cos(i*Math.PI/90),0,-3*Math.sin(i*Math.PI/90)));
      const plane=new T.Group();
      plane.rotation.x=options.inclination*Math.PI/180;
      plane.add(new T.Line(new T.BufferGeometry().setFromPoints(ring),new T.LineBasicMaterial({color:0x79f4ff})),this.track);
      this.contents.add(plane);
      ship.scale.setScalar(.085);ship.position.x=3;this.track.add(ship);
    }else this.contents.add(ship);
    this.paint();
  }
  show(angle:number){
    if(this.orbit)this.track.rotation.y=angle;
    this.paint();
  }
  async enter(){
    if(!navigator.xr||this.closed)return;
    const session=await navigator.xr.requestSession('immersive-vr');
    if(this.closed){await session.end();return;}
    const r=this.renderer;
    r.xr.enabled=true;
    session.addEventListener('end',()=>{
      if(this.closed)return;
      r.setAnimationLoop(null);r.xr.enabled=false;
      this.contents.position.set(0,0,0);this.contents.scale.setScalar(1);this.reset();
    },{once:true});
    try{
      this.contents.position.set(0,1.4,-3);this.contents.scale.setScalar(.32);
      await r.xr.setSession(session);if(!this.closed)r.setAnimationLoop(this.paint);
    }catch(e){await session.end();throw e;}
  }
  destroy(){
    this.closed=true;this.resize.disconnect();this.controls.dispose();this.renderer.setAnimationLoop(null);
    void this.renderer.xr.getSession()?.end().catch(()=>{});
    dispose(this.contents);this.renderer.dispose();
  }
}

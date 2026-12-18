import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Transfer } from './transfer';

export function createRenderer(canvas:HTMLCanvasElement){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  const controlsScene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(42,1,.01,120);
  camera.position.set(0,2.7,1.75);
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.minDistance=.45;
  controls.maxDistance=12;
  const draw=()=>renderer.render(controlsScene,camera);
  const resize=new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(w,h,false);
    draw();
  });
  resize.observe(canvas);
  controls.addEventListener('change',draw);
  let active:Transfer|undefined;
  let ship:THREE.Mesh,origin:THREE.Mesh,target:THREE.Mesh;
  function release(){
    for(const item of controlsScene.children){
      if(item instanceof THREE.Line||item instanceof THREE.Mesh){
        item.geometry.dispose();
        const materials=Array.isArray(item.material)?item.material:[item.material];
        for(const material of materials)material.dispose();
      }
    }
    controlsScene.clear();
  }
  function sphere(color:string,r:number){
    const ball=new THREE.Mesh(new THREE.SphereGeometry(r,28,18),new THREE.MeshBasicMaterial({color}));
    controlsScene.add(ball);
    return ball;
  }
  function set(model:Transfer,fraction:number){
    const point=(p:{x:number;y:number})=>new THREE.Vector3(p.x/model.extent,0,-p.y/model.extent);
    if(active!==model){
      release();
      active=model;
      const line=(path:THREE.Vector3[],color:string)=>controlsScene.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(path),new THREE.LineBasicMaterial({color})));
      for(const planet of [model.from,model.to]){
        line(Array.from({length:201},(_,i)=>point({x:planet.r*Math.cos(Math.PI*i/100),y:planet.r*Math.sin(Math.PI*i/100)})),'#524c87');
      }
      line(model.path.map(point),'#6bf4d6');
      sphere('#ffd087',.027);
      origin=sphere(model.from.color,.023);
      target=sphere(model.to.color,.023);
      ship=sphere('#ffffff',.014);
    }
    const pos=model.position(fraction);
    origin.position.copy(point(pos.origin));
    target.position.copy(point(pos.target));
    ship.position.copy(point(pos.ship));
    ship.position.y=.02;
    draw();
  }
  return {set,dispose:()=>{resize.disconnect();controls.removeEventListener('change',draw);controls.dispose();release();renderer.dispose();}};
}

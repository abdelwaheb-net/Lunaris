import { Injectable } from '@angular/core';
import * as THREE from 'three';
import { rad, tangent } from './geodesy';
import type { Profile } from './horizon-profile.service';
import type { HorizonVisibilityService } from './horizon-visibility.service';

type Sky=ReturnType<HorizonVisibilityService['at']>;
type Layer=THREE.Mesh|THREE.LineSegments;
function vector(az:number,horizontal:number,up:number){
  return new THREE.Vector3(horizontal*Math.sin(az*rad),up,-horizontal*Math.cos(az*rad));
}
function pointing(az:number,alt:number,length:number){
  return vector(az,length*Math.cos(alt*rad),length*Math.sin(alt*rad));
}

@Injectable()
export class Terrain3dService {
  private renderer?:THREE.WebGLRenderer;
  private readonly scene=new THREE.Scene();
  private readonly camera=new THREE.PerspectiveCamera(55,1,.1,250000);
  private layers:Layer[]=[];
  private terrain:Layer[]=[];
  private bodies:THREE.Mesh[]=[];
  private radius=1;
  private skyRadius=1;

  start(el:HTMLCanvasElement){
    this.renderer=new THREE.WebGLRenderer({canvas:el,alpha:true,antialias:true});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    this.scene.add(new THREE.HemisphereLight(0xeafaff,0x6a85ae,1.75));
    const light=new THREE.DirectionalLight(0xffd8ac,2.25);
    light.position.set(-.5,.55,-.7);
    this.scene.add(light);
  }
  private add(layer:Layer,terrain=false){
    this.layers.push(layer);this.scene.add(layer);
    if(terrain)this.terrain.push(layer);
  }
  private clear(){
    for(const o of this.layers){
      this.scene.remove(o);o.geometry.dispose();
      for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();
    }
    this.layers=[];this.terrain=[];this.bodies=[];
  }
  dispose(){this.clear();this.renderer?.dispose();this.renderer=undefined;}
  resize(width:number,height:number){
    this.renderer?.setSize(width,height,false);
    this.camera.aspect=width/height;
  }
  build(p:Profile){
    this.clear();
    const {scan,observer}=p;
    if(!scan||observer===null||!p.highest)return;
    const objects=p.enabled?p.objects:[];
    this.radius=scan.radius;
    this.skyRadius=1.4*Math.max(this.radius,...objects.map(o=>o.distance));
    const n=scan.distances.length,vertices:number[]=[],colors:number[]=[],indices:number[]=[];
    const valid=new Uint8Array(360*n);
    const tint=new THREE.Color();
    // East, up, south. Coordinates in metres, without vertical exaggeration.
    for(let a=0;a<360;a++)for(let i=0;i<n;i++){
      const h=scan.heights[a][i];
      if(!Number.isFinite(h)){vertices.push(0,0,0);colors.push(0,0,0);continue;}
      valid[a*n+i]=1;
      const {forward,up}=tangent(scan.distances[i],h,observer);
      const v=vector(a,forward,up);
      vertices.push(v.x,v.y,v.z);
      const f=Math.atan((h-observer)/300)/Math.PI+.5;
      tint.setHSL(.49-.38*f,.32,.08+.26*f);
      colors.push(tint.r,tint.g,tint.b);
    }
    const outline:THREE.Vector3[]=[];
    for(let a=0;a<360;a++){
      const b=(a+1)%360;
      for(let i=1;i<n;i++){
        const j=a*n+i,k=b*n+i;
        if(valid[j-1]&&valid[k-1]&&valid[j]&&valid[k])indices.push(j-1,j,k,k,k-1,j-1);
      }
      const u=p.rays[a].peak,v=p.rays[b].peak;
      if(u&&v&&p.rays[a].complete&&p.rays[b].complete){
        outline.push(pointing(a,u.angle,scan.radius),pointing(b,v.angle,scan.radius));
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    this.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})),true);
    const ridge=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(outline),
      new THREE.LineBasicMaterial({color:0x96ffe0,depthTest:false,depthWrite:false}));
    ridge.name='ridge';ridge.renderOrder=3;this.add(ridge,true);

    // Objects represent measured angular sectors. The base is schematic for angular inputs.
    const faces:THREE.Vector3[]=[];
    for(const o of objects){
      if(o.angle===null)continue;
      const count=Math.ceil(o.width),top=o.distance*Math.tan(o.angle*rad);
      const bottom=o.mode==='height'?top-o.value:Math.min(-p.eye,top-1);
      for(let i=0;i<count;i++){
        const a=o.azimuth-o.width/2+o.width*i/count,b=a+o.width/count;
        const u=vector(a,o.distance,top),v=vector(b,o.distance,top);
        const w=vector(a,o.distance,bottom),x=vector(b,o.distance,bottom);
        faces.push(u,w,v,w,x,v);
      }
    }
    if(faces.length)this.add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(faces),
      new THREE.MeshBasicMaterial({color:0xf89a5d,side:THREE.DoubleSide})));
    for(const color of [0xffcf64,0xe7f2ff]){
      const body=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),new THREE.MeshBasicMaterial({color}));
      this.add(body);this.bodies.push(body);
    }
    const marker=new THREE.Mesh(new THREE.SphereGeometry(this.radius*.018,16,8),new THREE.MeshBasicMaterial({color:0x72ffec}));
    marker.name='observer';this.add(marker);
  }
  draw(now:Sky,az:number,pitch:number,fov:number,overview:boolean,visible:boolean){
    if(!this.renderer||!this.layers.length)return;
    const camera=this.camera;
    camera.near=overview?2:.1;camera.far=this.skyRadius*4+15000;
    camera.fov=overview?58:fov;
    camera.updateProjectionMatrix();
    if(overview){
      camera.position.copy(pointing(az+180,pitch,this.radius*2.15));
      camera.lookAt(0,0,0);
    }else{
      camera.position.set(0,0,0);camera.lookAt(pointing(az,pitch,1));
    }
    for(const layer of this.terrain)layer.visible=visible&&(layer.name!=='ridge'||!overview);
    const observer=this.scene.getObjectByName('observer');
    if(observer)observer.visible=overview;
    for(const [i,b] of this.bodies.entries()){
      const body=i===0?now?.sun:now?.moon;
      b.visible=!!body;
      if(body){
        const length=overview ? .9*this.radius:this.skyRadius;
        b.position.copy(pointing(body.azimuth,body.altitude,length));
        b.scale.setScalar(length*(overview ? .033:.009));
      }
    }
    this.renderer.render(this.scene,camera);
  }
}

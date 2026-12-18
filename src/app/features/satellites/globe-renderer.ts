import { ArcType, Cartesian3, Color, JulianDate, Viewer, VerticalOrigin, Cartesian2 } from 'cesium';
import { localEarth } from '../observatory/earth-layers';
import type { GlobeFrame } from './orbit-globe.component';

export class OrbitRenderer{
  private readonly viewer:Viewer;
  constructor(host:HTMLElement){
    this.viewer=new Viewer(host,{baseLayer:false,baseLayerPicker:false,geocoder:false,homeButton:false,
      navigationHelpButton:false,fullscreenButton:false,sceneModePicker:false,animation:false,timeline:false,
      infoBox:false,selectionIndicator:false,scene3DOnly:true,shouldAnimate:false,automaticallyTrackDataSourceClocks:false,
      requestRenderMode:true,maximumRenderTimeChange:Infinity,showRenderLoopErrors:false});
    this.viewer.imageryLayers.addImageryProvider(localEarth());
    this.viewer.clock.canAnimate=false;
  }
  center(lat:number,lon:number,height:number){
    this.viewer.camera.flyTo({destination:Cartesian3.fromDegrees(lon,lat,height),duration:.8});
  }
  paint(frame:GlobeFrame){
    const v=this.viewer,{scene,entities}=v;
    v.clock.currentTime=JulianDate.fromDate(new Date(frame.time));
    scene.globe.enableLighting=frame.lights;
    v.imageryLayers.get(0).show=frame.base;
    scene.globe.baseColor=Color.fromCssColorString('#162e51');
    if(scene.skyAtmosphere)scene.skyAtmosphere.show=frame.air;
    scene.globe.showGroundAtmosphere=frame.air;
    entities.suspendEvents();
    try{
      entities.removeAll();
      for(const marker of frame.markers){
        const color=Color.fromCssColorString(marker.color);
        entities.add({position:Cartesian3.fromDegrees(marker.lon,marker.lat,marker.height),
          point:{pixelSize:marker.size,color,outlineColor:Color.BLACK,outlineWidth:marker.name?1:0},
          label:marker.name?{text:marker.name,font:'13px sans-serif',pixelOffset:new Cartesian2(0,-10),
            verticalOrigin:VerticalOrigin.BOTTOM,showBackground:true,fillColor:color}:undefined});
      }
      if(frame.arc.length>1)entities.add({polyline:{positions:frame.arc.map(p=>Cartesian3.fromDegrees(p.coord[1],p.coord[0],p.altitude*1000)),
        arcType:ArcType.NONE,width:2,material:Color.CYAN.withAlpha(.8)}});
    }finally{entities.resumeEvents();}
    scene.requestRender();
  }
  destroy(){if(!this.viewer.isDestroyed())this.viewer.destroy();}
}

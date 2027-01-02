import { Component, inject, input } from '@angular/core';
import { HilalHorizonService } from './hilal-horizon.service';
import { Scan } from './terrain-elevation.service';

@Component({
  selector:'app-terrain-source',
  template:`
    @if(scan();as s){
      <small>DEM · <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">Mapzen Terrarium / AWS ↗</a>
        · z{{s.zoom}} · {{s.tiles}} / {{s.expected}} · Δx ≈ {{ui.number(s.pitch,1,' m')}} · ΔAz = 1°
        · {{l('Distance')}} {{ui.number(s.distances[0],0,' m')}} – {{s.radius/1000}} km</small>
      <small>{{l('Retrieved')}} · <bdi>{{db.stamp(s.date)}}</bdi> · {{l('Survey date')}} · {{ui.missing}}</small>
      @if(s.modified.length){<details><summary>HTTP Last-Modified</summary>@for(m of s.modified;track m){<div dir="ltr">{{m}}</div>}</details>}
      <small>{{l('Sampling limits')}} {{l('Rounding is not accuracy.')}}</small>
      <details [open]="printable()">
        <summary>{{l('Source')}} · Mapzen</summary>
        <small lang="en" dir="ltr">ArcticDEM © DigitalGlobe imagery, NSF 1043681, 1559691 and 1542736.
          Australia © Commonwealth of Australia (Geoscience Australia) 2017. Austria © offene Daten Österreichs – DGM Österreich.
          Canada · Open Government Licence – Canada. EU-DEM · Copernicus, funded by the European Union.
          ETOPO1 · NOAA. Mexico · INEGI Continental relief 2016. New Zealand © Crown copyright 2011, LINZ and the New Zealand Government, all rights reserved.
          Norway © Kartverket. UK © Environment Agency copyright and/or database right 2015, all rights reserved.
          USGS · 3DEP, GMTED2010, SRTM. <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" rel="noopener noreferrer" target="_blank">Credits ↗</a></small>
      </details>
    }`,
  styles:[':host,small{display:block;overflow-wrap:anywhere}small,details{margin-block-start:6px}summary{cursor:pointer}']
})
export class TerrainSourceComponent{
  readonly scan=input.required<Scan|null>();readonly printable=input(false);
  readonly db=inject(HilalHorizonService);readonly ui=this.db.ui;readonly l=this.ui.label;
}

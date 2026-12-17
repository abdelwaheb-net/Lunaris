import { inject, AfterViewInit, ChangeDetectionStrategy, Component, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild, ElementRef } from '@angular/core';
import { DecimalPipe, NgStyle } from '@angular/common';
import * as L from 'leaflet';
import { SolarCalculationsService } from '../../core/luminaries.service';
import { AstronomyService } from '../../core/astronomy.service';
import { Location } from '../../models/astronomy.models';

@Component({ selector: 'app-solar-map', changeDetection: ChangeDetectionStrategy.OnPush, imports: [DecimalPipe, NgStyle], templateUrl: './solar-map.component.html', styleUrl: './solar-map.component.css' })
export class SolarMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) location!: Location;
  @Input({ required: true }) moment!: Date;
  @ViewChild('map') mapElement!: ElementRef<HTMLDivElement>;
  protected altitude = 0;
  protected bearing = 0;
  protected localClock = '';
  private readonly solar = inject(SolarCalculationsService);
  private readonly astronomy = inject(AstronomyService);
  private map?: L.Map;
  private marker?: L.CircleMarker;
  private nightLayers: L.Layer[] = [];

  ngAfterViewInit(): void {
    this.map = L.map(this.mapElement.nativeElement, { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView([18, 0], 2);
    L.control.zoom({ position: 'bottomright' }).addTo(this.map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    }).addTo(this.map);
    this.addTimezoneGrid();
    this.updateMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['location'] && !changes['moment']) return;
    const position = this.astronomy.sun(this.moment, this.location);
    this.altitude = position.altitude * 180 / Math.PI;
    this.bearing = position.azimuth;
    this.localClock = new Intl.DateTimeFormat('fr-FR', {
      timeZone: this.location.timezone, hour: '2-digit', minute: '2-digit'
    }).format(this.moment);
    if (this.map) this.updateMap();
  }
  ngOnDestroy(): void { this.map?.remove(); }
  protected focusLocation(): void { this.map?.flyTo([this.location.latitude, this.location.longitude], 6, { animate: true, duration: .8 }); }

  protected compassPosition(): Record<string, string> {
    const radius = 30 + (Math.max(0, Math.min(75, this.altitude)) / 75) * 29;
    const radians = (this.bearing - 90) * Math.PI / 180;
    return { left: `${50 + Math.cos(radians) * radius}%`, top: `${50 + Math.sin(radians) * radius}%` };
  }

  private updateMap(): void {
    const point: L.LatLngExpression = [this.location.latitude, this.location.longitude];
    if (this.marker) this.marker.setLatLng(point);
    else this.marker = L.circleMarker(point, { radius: 8, color: '#fff8e9', weight: 2, fillColor: '#f6b85f', fillOpacity: 1 }).addTo(this.map!);
    const tooltip = document.createElement('div');
    const name = document.createElement('b');
    name.textContent = this.location.city;
    tooltip.append(name, document.createElement('br'), `${this.location.latitude.toFixed(2)}°, ${this.location.longitude.toFixed(2)}°`);
    this.marker.bindTooltip(tooltip, { direction: 'top', offset: [0, -8] });
    this.drawNightArea();
  }

  private addTimezoneGrid(): void {
    if (!this.map) return;
    const group = L.layerGroup().addTo(this.map);
    for (let longitude = -180; longitude <= 180; longitude += 15) {
      L.polyline([[-85, longitude], [85, longitude]], { color: '#e4ecf6', weight: 1, opacity: .17, interactive: false }).addTo(group);
      if (longitude % 30 === 0 && longitude < 180) {
        const offset = longitude / 15;
        L.marker([0, longitude], { interactive: false, icon: L.divIcon({ className: 'timezone-tag', html: `UTC${offset > 0 ? '+' : ''}${offset}`, iconSize: [42, 16], iconAnchor: [21, 8] }) }).addTo(group);
      }
    }
  }

  private drawNightArea(): void {
    if (!this.map) return;
    this.nightLayers.forEach(layer => layer.remove());
    this.nightLayers = [];
    const solar = this.solar.subsolarPoint(this.moment);
    const nightStyle: L.PathOptions = { color: '#0a1028', weight: 0, fillColor: '#0a1028', fillOpacity: .62, interactive: false };
    if (Math.abs(solar.declination) < .5) {
      const dawn = this.wrapLongitude(solar.longitude - 90);
      const dusk = this.wrapLongitude(solar.longitude + 90);
      const ranges: [number, number][] = dawn < dusk ? [[-180, dawn], [dusk, 180]] : [[dusk, dawn]];
      this.nightLayers = ranges.map(([west, east]) => L.rectangle(L.latLngBounds([-89.9, west], [89.9, east]), nightStyle).addTo(this.map!));
      return;
    }
    const pole = solar.declination > 0 ? -89.9 : 89.9;
    const terminator: L.LatLngExpression[] = [];
    for (let longitude = 180; longitude >= -180; longitude -= 2) {
      const hourAngle = (longitude - solar.longitude) * Math.PI / 180;
      const latitude = Math.atan(-Math.cos(hourAngle) / Math.tan(solar.declination * Math.PI / 180)) * 180 / Math.PI;
      terminator.push([Math.max(-89.9, Math.min(89.9, latitude)), longitude]);
    }
    this.nightLayers = [L.polygon([[pole, -180], [pole, 180], ...terminator], nightStyle).addTo(this.map)];
  }

  private wrapLongitude(longitude: number): number { return ((longitude + 540) % 360) - 180; }
}

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { LocationService } from '../../core/location.service';
import { LiveMapComponent } from '../live-map/live-map.component';
import { CesiumScene } from './cesium-scene';

@Component({
  selector: 'app-observatory',
  imports: [LiveMapComponent],
  providers: [CesiumScene],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { position: fixed; inset: 0; z-index: 2000; background: #090e23; }'],
  template: `
    <app-live-map [observatory]="scene" [location]="locations.selected()"
      (locationChange)="locations.selected.set($event)" (dismiss)="close()" />
  `
})
export class ObservatoryComponent {
  protected readonly locations = inject(LocationService);
  protected readonly scene = inject(CesiumScene);
  private readonly router = inject(Router);

  protected close() { void this.router.navigateByUrl('/'); }
}

import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HilalSimulation } from '../hilal-simulation';
import { HilalCameraService } from './hilal-camera.service';
import { CameraConfigurationComponent } from './camera-configuration.component';
import { LensSimulatorComponent } from './lens-simulator.component';
import { HilalFramingViewComponent } from './hilal-framing-view.component';
import { ExposureSimulatorComponent } from './exposure-simulator.component';
import { AtmosphericPhotographyComponent } from './atmospheric-photography.component';
import { SensorAnalysisComponent } from './sensor-analysis.component';
import { PhotographyPlannerComponent } from './photography-planner.component';
import { CameraComparisonComponent } from './camera-comparison.component';
import { AstrophotographyGuideComponent } from './astrophotography-guide.component';
import { looks } from './camera-configuration.service';

@Component({
  imports:[RouterLink,CameraConfigurationComponent,LensSimulatorComponent,HilalFramingViewComponent,
    ExposureSimulatorComponent,AtmosphericPhotographyComponent,SensorAnalysisComponent,PhotographyPlannerComponent,
    CameraComparisonComponent,AstrophotographyGuideComponent],
  templateUrl:'./hilal-camera-studio.component.html',styleUrl:'./camera.css'
})
export class HilalCameraStudioComponent extends HilalSimulation{
  readonly cam=inject(HilalCameraService);readonly c=this.cam.configs;
  readonly looks=looks;readonly tab=signal(0);readonly panel=signal(1);
  readonly tabs=['Sensor analysis','Plan my evening','Camera comparison','Atmosphere','Observing guide'];
  readonly panels=['Camera','Lens','Exposure'];
  constructor(){super();this.speed.set(60);}
}

import { Component, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ExpertiseSelectorComponent } from '../../../shared/expertise-selector.component';
import { ComparisonComponent } from '../comparison.component';
import { SiteControlsComponent } from '../site-controls.component';
import { CrescentMapComponent } from '../map.component';
import { HilalForecastService } from './hilal-forecast.service';
import { HilalAnalysisHistoryService } from './hilal-analysis-history.service';
import { PersonalizedHilalForecastComponent } from './personalized-hilal-forecast.component';
import { VisibilityModelComparisonComponent } from './visibility-model-comparison.component';
import { GlobalCityComparisonComponent } from './global-city-comparison.component';
import { HilalAnalysisHistoryComponent } from './hilal-analysis-history.component';
import { ScientificReportGeneratorComponent } from './scientific-report-generator.component';
import { disclaimer } from './scientific-report.service';

@Component({
  selector:'app-hilal-intelligence-center',
  imports:[RouterLink,SiteControlsComponent,ExpertiseSelectorComponent,PersonalizedHilalForecastComponent,
    VisibilityModelComparisonComponent,GlobalCityComparisonComponent,CrescentMapComponent,
    HilalAnalysisHistoryComponent,ScientificReportGeneratorComponent,ComparisonComponent],
  templateUrl:'./hilal-intelligence-center.component.html',styleUrl:'./intelligence.css'
})
export class HilalIntelligenceCenterComponent{
  readonly forecast=inject(HilalForecastService);
  readonly history=inject(HilalAnalysisHistoryService);
  readonly h=this.forecast.h;
  readonly ui=this.h.ui;
  readonly l=this.ui.label;
  readonly disclaimer=disclaimer;
  readonly tabs=['Local forecast','Compare models','City comparison','Hilal world map','Analysis history','Scientific report'];
  readonly page=signal(inject(ActivatedRoute).snapshot.fragment==='cities'?2:0);
  constructor(){
    // Freeze the suggested evening before comparing other sites or changing the model.
    this.h.setDate(this.h.date());
    effect(()=>this.history.remember(this.forecast.card()));
  }
}

import { Route, Routes } from '@angular/router';
import { navigation } from './core/navigation';

const screens:Record<typeof navigation[number]['path'],NonNullable<Route['loadComponent']>> = {
  'ecosysteme': () => import('./features/universal/ecosystem.component').then(m => m.EcosystemComponent),
  'civilisations': () => import('./features/universal/scenarios.component').then(m => m.ScenariosComponent),
  'ressources': () => import('./features/universal/scenarios.component').then(m => m.ScenariosComponent),
  'itineraires': () => import('./features/universal/scenarios.component').then(m => m.ScenariosComponent),
  'depots': () => import('./features/universal/exchange.component').then(m => m.ExchangeComponent),
  'gouvernance': () => import('./features/universal/governance.component').then(m => m.GovernanceComponent),
  'investigation': () => import('./features/investigation/center.component').then(m => m.CenterComponent),
  'agents': () => import('./features/agents/orchestrator.component').then(m => m.OrchestratorComponent),
  'simulations': () => import('./features/simulation/grid.component').then(m => m.GridComponent),
  'federation': () => import('./features/federation/federation.component').then(m => m.FederationComponent),
  'provenance': () => import('./features/trust/trust.component').then(m => m.TrustComponent),
  'coordination': () => import('./features/network/coordination.component').then(m => m.CoordinationComponent),
  'simulateur': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'extremes': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'mondes': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'modelisation': () => import('./features/cosmic/modeling.component').then(m => m.ModelingComponent),
  'galaxies': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'espace-temps': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'confrontation': () => import('./features/cosmic/comparison.component').then(m => m.ComparisonComponent),
  'physique': () => import('./features/cosmic/studio.component').then(m => m.StudioComponent),
  'immersion': () => import('./features/cosmic/immersion.component').then(m => m.ImmersionComponent),
  'calculs': () => import('./features/cosmic/jobs.component').then(m => m.JobsComponent),
  'modeles': () => import('./features/cosmic/catalog.component').then(m => m.CatalogComponent),
  '': () => import('./features/dashboard/home.component').then(m => m.HomeComponent),
  'commande': () => import('./features/command/command.component').then(m => m.CommandComponent),
  'hilal/camera': () => import('./features/hilal/camera/hilal-camera-studio.component').then(m=>m.HilalCameraStudioComponent),
  'hilal/horizon': () => import('./features/hilal/horizon/hilal-horizon-center.component').then(m=>m.HilalHorizonCenterComponent),
  'hilal/intelligence': () => import('./features/hilal/intelligence/hilal-intelligence-center.component').then(m=>m.HilalIntelligenceCenterComponent),
  'hilal': loadHilal,
  'hilal/prochaine': loadHilal,
  'hilal/carte': loadHilal,
  'hilal/studio': () => import('./features/hilal/studio/hilal-studio.component').then(m => m.HilalStudioComponent),
  'hilal/assistant': loadHilal,
  'hilal/simulateur': () => import('./features/hilal/simulator.component').then(m => m.SimulatorComponent),
  'hilal/conditions': loadHilal,
  'hilal/calendrier': loadHilal,
  'hilal/historique': loadHilal,
  'hilal/modeles': loadHilal,
  'calendrier': loadHilal,
  'intelligence': () => import('./features/intelligence/intelligence.component').then(m => m.MissionIntelligenceComponent),
  'operations': () => import('./features/operations/operations.component').then(m => m.OperationsComponent),
  'echange': () => import('./features/exchange/exchange.component').then(m => m.ExchangeComponent),
  'ingenierie': () => import('./features/engineering/engineering.component').then(m => m.EngineeringComponent),
  'astronomie': () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
  'assistant': () => import('./features/assistant/assistant.component').then(m => m.AssistantComponent),
  'connaissances': () => import('./features/graph/graph.component').then(m => m.GraphComponent),
  'espace-profond': () => import('./features/deep-space/deep-space.component').then(m => m.DeepSpaceComponent),
  'decouverte': () => import('./features/discovery/discovery.component').then(m => m.DiscoveryComponent),
  'chronologie': () => import('./features/timeline/timeline.component').then(m => m.TimelineComponent),
  'conception': () => import('./features/designer/designer.component').then(m => m.DesignerComponent),
  'defense': () => import('./features/defense/defense.component').then(m => m.DefenseComponent),
  'participer': () => import('./features/citizen/citizen.component').then(m => m.CitizenComponent),
  'recherche': () => import('./features/research/research.component').then(m => m.ResearchComponent),
  'reseau': () => import('./features/network/network.component').then(m => m.NetworkComponent),
  'donnees': () => import('./features/lab/lab.component').then(m => m.LabComponent),
  'imagerie': () => import('./features/imaging/imaging.component').then(m => m.ImagingComponent),
  'signaux': () => import('./features/lab/lab.component').then(m => m.SignalsComponent),
  'projets': () => import('./features/workspace/workspace.component').then(m => m.WorkspaceComponent),
  'pilotage': () => import('./features/network/control.component').then(m => m.ControlComponent),
  'ciel': () => import('./features/sky/sky.component').then(m => m.SkyComponent),
  'planetarium': () => import('./features/planetarium/planetarium.component').then(m => m.PlanetariumComponent),
  'jumeau': () => import('./features/twin/twin.component').then(m => m.TwinComponent),
  'lune': () => import('./features/moon-tracker/moon-tracker-page.component').then(m => m.MoonComponent),
  'systeme': () => import('./features/solar-system/solar-system.component').then(m => m.SolarSystemComponent),
  'meteo': () => import('./features/space-weather/space-weather.component').then(m => m.SpaceWeatherComponent),
  'satellites': () => import('./features/satellites/satellites.component').then(m => m.SatellitesComponent),
  'missions': () => import('./features/missions/missions.component').then(m => m.MissionsComponent),
  'exoplanetes': () => import('./features/exoplanets/exoplanets.component').then(m => m.ExoplanetsComponent),
  'evenements': () => import('./features/events/events.component').then(m => m.EventsComponent),
  'eclipses': () => import('./features/eclipses/eclipses.component').then(m => m.EclipsesComponent),
  'conditions': () => import('./features/conditions/conditions.component').then(m => m.ConditionsComponent),
  'photo': () => import('./features/photography/photography.component').then(m => m.PhotographyComponent),
  'sites': () => import('./features/dark-sky/dark-sky.component').then(m => m.DarkSkyComponent),
  'academie': () => import('./features/academy/academy.component').then(m => m.AcademyComponent),
  'communaute': () => import('./features/community/community.component').then(m => m.CommunityComponent),
  'alertes': () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent),
  'reglages': () => import('./features/settings/settings.component').then(m => m.SettingsComponent)
};

function loadHilal() {
  return import('./features/hilal/hilal.component').then(m => m.HilalComponent);
}

export const routes: Routes = [
  ...navigation.map(({path,title})=>({path,title:title+' · Lunaris',loadComponent:screens[path]})),
  {
    path: 'observatoire', title: 'Observatoire terrestre 3D · Lunaris',
    loadComponent: async () => {
      Object.assign(window, { CESIUM_BASE_URL: new URL('cesium/', document.baseURI).href });
      return (await import('./features/observatory/observatory.component')).ObservatoryComponent;
    }
  },
  { path: '**', redirectTo: '' }
];

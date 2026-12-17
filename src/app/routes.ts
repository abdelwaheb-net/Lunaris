import { Routes } from '@angular/router';

export const destinations = [
  { path: '', title: 'Dashboard', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    loadComponent: () => import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent) },
  { path: 'ciel', title: 'Sky Observatory', icon: 'M2 17a10 10 0 0 1 20 0M2 18h20M12 5v5m-2-2h4M6 12l2 2m10-2-2 2',
    loadComponent: () => import('./features/sky/sky.component').then(m => m.SkyComponent) },
  { path: 'lune', title: 'Moon', icon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
    loadComponent: () => import('./features/moon-tracker/moon-tracker-page.component').then(m => m.MoonComponent) },
  { path: 'systeme', title: 'Solar System', icon: 'M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 18C-3 10 20 0 21 6S4 24 3 18Z',
    loadComponent: () => import('./features/solar-system/solar-system.component').then(m => m.SolarSystemComponent) },
  { path: 'planetarium', title: 'Planetarium', icon: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
    loadComponent: () => import('./features/planetarium/planetarium.component').then(m => m.PlanetariumComponent) },
  { path: 'assistant', title: 'Lunaris AI', icon: 'M10 3l2.5 7L20 12l-7.5 2L10 21l-2-7-6-2 6-2zM19 2v5m-2.5-2.5h5',
    loadComponent: () => import('./features/assistant/assistant.component').then(m => m.AssistantComponent) },
  { path: 'meteo', title: 'Space Weather', icon: 'M1 13h5l3-9 5 16 3-10 2 3h4',
    loadComponent: () => import('./features/space-weather/space-weather.component').then(m => m.SpaceWeatherComponent) },
  { path: 'satellites', title: 'Satellites', icon: 'M8 12l5-5 5 5-5 5zM3 6l4-4 4 4-4 4zM14 18l4-4 4 4-4 4zM9 15l-5 5m0-7a7 7 0 0 1 7 7',
    loadComponent: () => import('./features/satellites/satellites.component').then(m => m.SatellitesComponent) },
  { path: 'eclipses', title: 'Eclipses', icon: 'M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0M12 1v3m0 16v3M1 12h3m16 0h3',
    loadComponent: () => import('./features/eclipses/eclipses.component').then(m => m.EclipsesComponent) },
  { path: 'photo', title: 'Photography', icon: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
    loadComponent: () => import('./features/photography/photography.component').then(m => m.PhotographyComponent) },
  { path: 'sites', title: 'Dark Sky', icon: 'M2 20l8-13 5 8 3-5 5 10zM18 2v5m-2.5-2.5h5',
    loadComponent: () => import('./features/dark-sky/dark-sky.component').then(m => m.DarkSkyComponent) },
  { path: 'academie', title: 'Academy', icon: 'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14',
    loadComponent: () => import('./features/academy/academy.component').then(m => m.AcademyComponent) },
  { path: 'alertes', title: 'Notifications', icon: 'M5 10a7 7 0 0 1 14 0v5l2 3H3l2-3zM10 21h4',
    loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent) },
  { path: 'reglages', title: 'Settings', icon: 'M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    loadComponent: () => import('./features/settings/settings.component').then(m => m.SettingsComponent) }
];

export const routes: Routes = [
  ...destinations.map(({ path, title, loadComponent }) => ({ path, title: title + ' · Lunaris', loadComponent })),
  {
    path: 'observatoire', title: 'Observatoire terrestre 3D · Lunaris',
    loadComponent: async () => {
      Object.assign(window, { CESIUM_BASE_URL: new URL('cesium/', document.baseURI).href });
      return (await import('./features/observatory/observatory.component')).ObservatoryComponent;
    }
  },
  { path: '**', redirectTo: '' }
];

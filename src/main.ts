import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideRouter([
      { path: '', pathMatch: 'full', title: 'Lunaris — Le ciel, ici et maintenant', children: [] },
      {
        path: 'observatoire',
        title: 'Observatoire terrestre 3D · Lunaris',
        loadComponent: async () => {
          // Resolve workers, textures and star catalogues before evaluating Cesium.
          Object.assign(window, { CESIUM_BASE_URL: new URL('cesium/', document.baseURI).href });
          return (await import('./app/features/observatory/observatory.component')).ObservatoryComponent;
        }
      }
    ])
  ]
}).catch(err => console.error(err));

import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'control' },
  {
    path: 'control',
    loadComponent: () => import('./pages/control/control.component').then((m) => m.ControlComponent),
  },
  {
    path: 'overlay/draft',
    loadComponent: () =>
      import('./pages/overlay/draft/draft-overlay.component').then((m) => m.DraftOverlayComponent),
  },
  {
    path: 'overlay/ingame',
    loadComponent: () =>
      import('./pages/overlay/ingame/ingame-overlay.component').then((m) => m.IngameOverlayComponent),
  },
];

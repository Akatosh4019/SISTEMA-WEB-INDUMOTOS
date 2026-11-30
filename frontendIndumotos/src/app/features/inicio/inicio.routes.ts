import { Routes } from '@angular/router';

/** Rutas del módulo inicio (se cargan dentro del armazón /app). */
export const INICIO_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home.page').then(m => m.HomePage) }
];

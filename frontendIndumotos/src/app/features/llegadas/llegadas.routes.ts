import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo llegadas (se cargan dentro del armazón /app). */
export const LLEGADAS_ROUTES: Routes = [
  {
    path: 'llegadas',
    canActivate: [permissionGuard],
    data: { permissions: ['LLEGADAS_REGISTRAR', 'INVENTARIO_CONSULTAR'] },
    loadComponent: () => import('./pages/llegadas/llegadas.page').then((m) => m.LlegadasPage),
  },
];

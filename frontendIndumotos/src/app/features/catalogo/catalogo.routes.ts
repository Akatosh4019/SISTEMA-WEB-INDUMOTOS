import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo catalogo (se cargan dentro del armazón /app). */
export const CATALOGO_ROUTES: Routes = [
  { path: 'modelos', canActivate: [permissionGuard], data: { permission: 'CATALOGO_GESTIONAR' }, loadComponent: () => import('./pages/modelos/modelos.page').then(m => m.ModelosPage) }
];

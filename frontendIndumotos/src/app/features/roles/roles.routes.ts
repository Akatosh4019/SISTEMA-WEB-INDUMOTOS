import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo roles (se cargan dentro del armazón /app). */
export const ROLES_ROUTES: Routes = [
  { path: 'permisos', canActivate: [permissionGuard], loadComponent: () => import('./pages/permisos/permisos.page').then(m => m.PermisosPage) }
];

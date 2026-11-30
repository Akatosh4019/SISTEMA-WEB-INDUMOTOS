import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo reportes (se cargan dentro del armazón /app). */
export const REPORTES_ROUTES: Routes = [
  { path: 'reportes', canActivate: [permissionGuard], data: { permission: 'REPORTES_CONSULTAR' }, loadComponent: () => import('./pages/reportes/reportes.page').then(m => m.ReportesPage) }
];

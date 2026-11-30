import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo distribucion (se cargan dentro del armazón /app). */
export const DISTRIBUCION_ROUTES: Routes = [
  { path: 'solicitudes', canActivate: [permissionGuard], data: { permission: 'SOLICITUDES_CONSULTAR' }, loadComponent: () => import('./pages/solicitudes/solicitudes.page').then(m => m.SolicitudesPage) },
  { path: 'ubicaciones', canActivate: [permissionGuard], data: { permission: 'UBICACIONES_CONSULTAR' }, loadComponent: () => import('./pages/ubicaciones/ubicaciones.page').then(m => m.UbicacionesPage) },
  { path: 'seguimiento', canActivate: [permissionGuard], data: { permissions: ['SOLICITUDES_CONSULTAR', 'UBICACIONES_CONSULTAR'] }, loadComponent: () => import('./pages/seguimiento/seguimiento.page').then(m => m.SeguimientoPage) }
];

import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo ventas (se cargan dentro del armazón /app). */
export const VENTAS_ROUTES: Routes = [
  { path: 'ventas/buscar', canActivate: [permissionGuard], data: { permission: 'COMERCIAL_BUSCAR' }, loadComponent: () => import('./pages/buscar/buscar.page').then(m => m.BuscarMotosPage) },
  { path: 'ventas/solicitudes', canActivate: [permissionGuard], data: { permissions: ['VENTA_SOLICITAR', 'VENTA_ATENDER'] }, loadComponent: () => import('./pages/solicitudes/solicitudes.page').then(m => m.SolicitudesVentaPage) },
  { path: 'ventas/iniciar', canActivate: [permissionGuard], data: { permission: 'VENTAS_REGISTRAR' }, loadComponent: () => import('./pages/iniciar-venta/iniciar-venta.page').then(m => m.IniciarVentaPage) },
  { path: 'ventas/ensamblaje', canActivate: [permissionGuard], data: { permissions: ['VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] }, loadComponent: () => import('./pages/ensamblaje/ensamblaje.page').then(m => m.EnsamblajePage) },
  { path: 'iniciar-venta', redirectTo: 'ventas/iniciar', pathMatch: 'full' },
  { path: 'ensamblaje', redirectTo: 'ventas/ensamblaje', pathMatch: 'full' }
];

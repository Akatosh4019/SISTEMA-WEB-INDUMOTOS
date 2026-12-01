import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo inventario (se cargan dentro del armazón /app). */
export const INVENTARIO_ROUTES: Routes = [
  {
    path: 'inventario/:id/historial',
    canActivate: [permissionGuard],
    data: { permission: 'INVENTARIO_CONSULTAR' },
    loadComponent: () =>
      import('./pages/historial-moto/historial-moto.page').then((m) => m.HistorialMotoPage),
  },
  {
    path: 'inventario',
    canActivate: [permissionGuard],
    data: { permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR', 'FICHAS_REGISTRAR'] },
    loadComponent: () => import('./pages/inventario/inventario.page').then((m) => m.InventarioPage),
  },
];

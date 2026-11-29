import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { permissionGuard } from './core/permission.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/login.page').then(m => m.LoginPage) },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/shell.page').then(m => m.ShellPage),
    children: [
      { path: 'buscar-motos', canActivate: [permissionGuard], data: { permission: 'COMERCIAL_BUSCAR' }, loadComponent: () => import('./pages/comercial-buscar.page').then(m => m.ComercialBuscarPage) },
      { path: 'mis-solicitudes', canActivate: [permissionGuard], data: { permissions: ['VENTA_SOLICITAR','VENTA_ATENDER','PREPARACION_ACTUALIZAR'] }, loadComponent: () => import('./pages/comercial-solicitudes.page').then(m => m.ComercialSolicitudesPage) },
      { path: 'inventario/:id/historial', canActivate: [permissionGuard], data: { permission: 'INVENTARIO_CONSULTAR' }, loadComponent: () => import('./pages/historial-moto.page').then(m => m.HistorialMotoPage) },
      { path: '', loadComponent: () => import('./pages/home.page').then(m => m.HomePage) },
      { path: 'llegadas', canActivate: [permissionGuard], data: { permissions: ['LLEGADAS_REGISTRAR', 'INVENTARIO_CONSULTAR'] }, loadComponent: () => import('./pages/llegadas.page').then(m => m.LlegadasPage) },
      { path: 'fichas', redirectTo: 'inventario?registro=1' },
      { path: 'catalogo', canActivate: [permissionGuard], data: { permission: 'CATALOGO_GESTIONAR' }, loadComponent: () => import('./pages/catalogo.page').then(m => m.CatalogoPage) },
      { path: 'inventario', canActivate: [permissionGuard], data: { permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR', 'FICHAS_REGISTRAR'] }, loadComponent: () => import('./pages/inventario.page').then(m => m.InventarioPage) },
      { path: 'compania', redirectTo: 'usuarios' },
      { path: 'control-datos', redirectTo: 'inventario', pathMatch: 'full' },
      { path: 'solicitudes', canActivate: [permissionGuard], data: { permission: 'SOLICITUDES_CONSULTAR' }, loadComponent: () => import('./pages/solicitudes.page').then(m => m.SolicitudesPage) },
      { path: 'ubicaciones', canActivate: [permissionGuard], data: { permission: 'UBICACIONES_CONSULTAR' }, loadComponent: () => import('./pages/ubicaciones.page').then(m => m.UbicacionesPage) },
      { path: 'seguimiento', canActivate: [permissionGuard], data: { permission: 'SOLICITUDES_CONSULTAR' }, loadComponent: () => import('./pages/seguimiento.page').then(m => m.SeguimientoPage) },
      { path: 'usuarios', canActivate: [permissionGuard], data: { permissions: ['USUARIOS_CREAR', 'USUARIOS_CONSULTAR'] }, loadComponent: () => import('./pages/usuarios.page').then(m => m.UsuariosPage) },
      { path: 'permisos', canActivate: [permissionGuard], loadComponent: () => import('./pages/permisos.page').then(m => m.PermisosPage) }
    ]
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' }
];

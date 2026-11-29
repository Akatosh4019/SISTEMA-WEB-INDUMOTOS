import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { permissionGuard } from './core/permission.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./pages/acceso/login.page').then(m => m.LoginPage) },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/estructura/shell.page').then(m => m.ShellPage),
    children: [
      { path: 'ventas/buscar', canActivate: [permissionGuard], data: { permission: 'COMERCIAL_BUSCAR' }, loadComponent: () => import('./pages/ventas/buscar.page').then(m => m.BuscarMotosPage) },
      { path: 'ventas/solicitudes', canActivate: [permissionGuard], data: { permissions: ['VENTA_SOLICITAR', 'VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] }, loadComponent: () => import('./pages/ventas/solicitudes.page').then(m => m.SolicitudesVentaPage) },
      // Rutas anteriores de Ventas (enlaces guardados).
      { path: 'ventas/registro', canActivate: [permissionGuard], data: { permission: 'VENTAS_REGISTRAR' }, loadComponent: () => import('./pages/ventas/iniciar-venta.page').then(m => m.IniciarVentaPage) },
      { path: 'ventas/ensamblaje', canActivate: [permissionGuard], data: { permissions: ['VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] }, loadComponent: () => import('./pages/ventas/ensamblaje.page').then(m => m.EnsamblajePage) },
      { path: 'iniciar-venta', redirectTo: 'ventas/registro', pathMatch: 'full' },
      { path: 'ensamblaje', redirectTo: 'ventas/ensamblaje', pathMatch: 'full' },
      { path: 'buscar-motos', redirectTo: 'ventas/buscar', pathMatch: 'full' },
      { path: 'mis-solicitudes', redirectTo: 'ventas/solicitudes', pathMatch: 'full' },
      { path: 'inventario/:id/historial', canActivate: [permissionGuard], data: { permission: 'INVENTARIO_CONSULTAR' }, loadComponent: () => import('./pages/historial-moto.page').then(m => m.HistorialMotoPage) },
      { path: '', loadComponent: () => import('./pages/inicio/home.page').then(m => m.HomePage) },
      { path: 'llegadas', canActivate: [permissionGuard], data: { permissions: ['LLEGADAS_REGISTRAR', 'INVENTARIO_CONSULTAR'] }, loadComponent: () => import('./pages/llegadas/llegadas.page').then(m => m.LlegadasPage) },
      { path: 'fichas', redirectTo: 'inventario?registro=1' },
      { path: 'modelos', canActivate: [permissionGuard], data: { permission: 'CATALOGO_GESTIONAR' }, loadComponent: () => import('./pages/modelos/modelos.page').then(m => m.ModelosPage) },
      { path: 'catalogo', redirectTo: 'modelos', pathMatch: 'full' },
      { path: 'inventario', canActivate: [permissionGuard], data: { permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR', 'FICHAS_REGISTRAR'] }, loadComponent: () => import('./pages/inventario/inventario.page').then(m => m.InventarioPage) },
      { path: 'compania', redirectTo: 'usuarios' },
      { path: 'control-datos', redirectTo: 'inventario', pathMatch: 'full' },
      { path: 'solicitudes', canActivate: [permissionGuard], data: { permission: 'SOLICITUDES_CONSULTAR' }, loadComponent: () => import('./pages/solicitudes/solicitudes.page').then(m => m.SolicitudesPage) },
      { path: 'ubicaciones', canActivate: [permissionGuard], data: { permission: 'UBICACIONES_CONSULTAR' }, loadComponent: () => import('./pages/ubicaciones/ubicaciones.page').then(m => m.UbicacionesPage) },
      { path: 'seguimiento', canActivate: [permissionGuard], data: { permissions: ['SOLICITUDES_CONSULTAR', 'UBICACIONES_CONSULTAR'] }, loadComponent: () => import('./pages/seguimiento/seguimiento.page').then(m => m.SeguimientoPage) },
      { path: 'reportes', canActivate: [permissionGuard], data: { permission: 'REPORTES_CONSULTAR' }, loadComponent: () => import('./pages/reportes/reportes.page').then(m => m.ReportesPage) },
      { path: 'usuarios', canActivate: [permissionGuard], data: { permissions: ['USUARIOS_CREAR', 'USUARIOS_CONSULTAR'] }, loadComponent: () => import('./pages/trabajadores/usuarios.page').then(m => m.UsuariosPage) },
      { path: 'permisos', canActivate: [permissionGuard], loadComponent: () => import('./pages/roles/permisos.page').then(m => m.PermisosPage) }
    ]
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' }
];

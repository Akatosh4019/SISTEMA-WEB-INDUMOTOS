import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { VENTAS_ROUTES } from './features/ventas/ventas.routes';
import { INVENTARIO_ROUTES } from './features/inventario/inventario.routes';
import { INICIO_ROUTES } from './features/inicio/inicio.routes';
import { LLEGADAS_ROUTES } from './features/llegadas/llegadas.routes';
import { CATALOGO_ROUTES } from './features/catalogo/catalogo.routes';
import { DISTRIBUCION_ROUTES } from './features/distribucion/distribucion.routes';
import { REPORTES_ROUTES } from './features/reportes/reportes.routes';
import { TRABAJADORES_ROUTES } from './features/trabajadores/trabajadores.routes';
import { ROLES_ROUTES } from './features/roles/roles.routes';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/acceso/pages/login/login.page').then(m => m.LoginPage) },
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.page').then(m => m.ShellPage),
    children: [
      ...VENTAS_ROUTES,
      // Rutas anteriores de Ventas (enlaces guardados).
      { path: 'buscar-motos', redirectTo: 'ventas/buscar', pathMatch: 'full' },
      { path: 'mis-solicitudes', redirectTo: 'ventas/solicitudes', pathMatch: 'full' },
      ...INVENTARIO_ROUTES,
      ...INICIO_ROUTES,
      ...LLEGADAS_ROUTES,
      { path: 'fichas', redirectTo: 'inventario?registro=1' },
      ...CATALOGO_ROUTES,
      { path: 'catalogo', redirectTo: 'modelos', pathMatch: 'full' },
      { path: 'compania', redirectTo: 'usuarios' },
      { path: 'control-datos', redirectTo: 'inventario', pathMatch: 'full' },
      ...DISTRIBUCION_ROUTES,
      ...REPORTES_ROUTES,
      ...TRABAJADORES_ROUTES,
      ...ROLES_ROUTES,
    ]
  },
  { path: '', pathMatch: 'full', redirectTo: 'app' },
  { path: '**', redirectTo: 'app' }
];

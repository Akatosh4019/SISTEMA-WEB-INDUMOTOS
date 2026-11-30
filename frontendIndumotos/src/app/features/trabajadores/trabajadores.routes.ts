import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/auth/permission.guard';

/** Rutas del módulo trabajadores (se cargan dentro del armazón /app). */
export const TRABAJADORES_ROUTES: Routes = [
  { path: 'usuarios', canActivate: [permissionGuard], data: { permissions: ['USUARIOS_CREAR', 'USUARIOS_CONSULTAR'] }, loadComponent: () => import('./pages/usuarios/usuarios.page').then(m => m.UsuariosPage) }
];

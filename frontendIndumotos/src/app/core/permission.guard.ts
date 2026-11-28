import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, of } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Permite la ruta si la cuenta tiene al menos uno de los permisos indicados en
 * `data.permissions` (o `data.permission`). Reutiliza el perfil ya cargado y solo
 * consulta `/auth/me` cuando todavía no existe.
 */
export const permissionGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const permissions: string[] = route.data['permissions'] ?? [route.data['permission'] ?? 'PERMISOS_ASIGNAR'];
  const evaluar = () => permissions.some(p => auth.can(p)) ? true : router.createUrlTree(['/app']);
  return auth.access() ? of(evaluar()) : auth.loadAccess().pipe(map(evaluar));
};

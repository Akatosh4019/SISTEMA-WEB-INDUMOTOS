import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';

/** Pantalla a la que volver tras iniciar sesión (solo rutas internas del sistema). */
export function rutaDeRegreso(url: string | null | undefined): { volver?: string } {
  return url && url.startsWith('/app') && url !== '/app' ? { volver: url } : {};
}

/** Valida la ruta recibida en ?volver= para no redirigir fuera del sistema. */
export function destinoSeguro(volver: string | null | undefined): string {
  return volver && /^\/app(\/|\?|$)/.test(volver) && !volver.includes('//') ? volver : '/app';
}

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureToken().pipe(map(token => token ? true
    : router.createUrlTree(['/login'], { queryParams: rutaDeRegreso(state.url) })));
};

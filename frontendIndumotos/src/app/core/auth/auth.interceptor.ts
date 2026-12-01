import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const publicAuth = request.url.endsWith('/api/v1/auth/login') || request.url.endsWith('/api/v1/auth/refresh');
  if (publicAuth || request.url.endsWith('/api/v1/auth/logout')) return next(request);
  const version = auth.versionActual();
  return auth.ensureToken().pipe(switchMap(token => {
    if (!token) {
      auth.irAlLogin();
      return throwError(() => new Error('Sesión vencida'));
    }
    return next(request.clone({setHeaders:{Authorization:`Bearer ${token}`}})).pipe(
      catchError((error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 401) {
          auth.invalidarSesion(version);
        }
        return throwError(() => error);
      }));
  }));
};

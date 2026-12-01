import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, Subject, catchError, defaultIfEmpty, defer, finalize, map, of, shareReplay, switchMap, takeUntil, tap } from 'rxjs';

export interface AccessProfile {
  usuarioId: number;
  nombreUsuario: string;
  rolCodigo: string;
  permisos: { codigo: string; permitido: boolean }[];
  /** Lo decide el backend: PANTALLA (Vitrina, sin aviso de inactividad) o TRABAJADOR. */
  modo?: 'PANTALLA' | 'TRABAJADOR';
  /** Motivo por el que la sede de la cuenta no cumple la regla de su rol (null si la cumple). */
  avisoSede?: string | null;
}

interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenState = signal(sessionStorage.getItem('indumotos_token') ?? '');
  private renovacion?: Observable<string>;
  private readonly router = inject(Router);
  private readonly cancelarRenovacion = new Subject<void>();
  private versionSesion = 0;
  private cerrada = sessionStorage.getItem('indumotos_sesion_cerrada') === '1';
  versionActual(): number { return this.versionSesion; }
  sesionCerrada(): boolean { return this.cerrada; }
  irAlLogin(): void {
    if (this.router.url.startsWith('/login')) return;
    const url = this.router.url;
    const queryParams = this.sessionNotice() && url.startsWith('/app') && url !== '/app' ? { volver: url } : {};
    void this.router.navigate(['/login'], { queryParams });
  }
  invalidarSesion(version = this.versionSesion): void {
    if (version !== this.versionSesion || this.cerrada) return;
    this.logout('Tu sesión terminó por seguridad. Ingresa de nuevo.');
    this.irAlLogin();
  }
  readonly access = signal<AccessProfile | null>(null);
  readonly sessionNotice = signal('');
  readonly authenticated = computed(() => Boolean(this.tokenState()) &&
    Date.now() < Number(sessionStorage.getItem('indumotos_expires_at') ?? 0));

  token(): string {
    const expiresAt = Number(sessionStorage.getItem('indumotos_expires_at') ?? 0);
    return Date.now() < expiresAt ? this.tokenState() : '';
  }

  /** Milisegundos que le quedan al pase de acceso (0 si no hay sesión). */
  tiempoRestante(): number {
    return Math.max(0, Number(sessionStorage.getItem('indumotos_expires_at') ?? 0) - Date.now());
  }

  /**
   * Devuelve un pase válido. Se renueva si le quedan menos de 2 minutos, o siempre si `forzar` es true
   * (por ejemplo, al elegir "Seguir conectado" o mientras la persona trabaja sin guardar).
   */
  ensureToken(forzar = false): Observable<string> {
    if (this.cerrada) return of('');
    const version = this.versionSesion;
    const expiresAt = Number(sessionStorage.getItem('indumotos_expires_at') ?? 0);
    if (!forzar && this.tokenState() && expiresAt - Date.now() > 120_000) return of(this.tokenState());
    if (this.renovacion) return this.renovacion;
    this.renovacion = this.http.post<LoginResponse>('/api/v1/auth/refresh', {},
      {withCredentials:true, headers:{'X-Indumotos-Refresh':'1'}}).pipe(
      tap(response => { if (version === this.versionSesion && !this.cerrada) this.guardarToken(response); }),
      map(response => version === this.versionSesion && !this.cerrada ? response.accessToken : ''),
      catchError(() => {
        this.invalidarSesion(version);
        return of('');
      }),
      takeUntil(this.cancelarRenovacion),
      defaultIfEmpty(''),
      finalize(() => { if (version === this.versionSesion) this.renovacion = undefined; }),
      shareReplay({ bufferSize: 1, refCount: true })
    );
    return this.renovacion;
  }

  login(nombreUsuario: string, clave: string): Observable<LoginResponse> {
    const version = ++this.versionSesion;
    this.cancelarRenovacion.next();
    this.renovacion = undefined;
    return this.http.post<LoginResponse>('/api/v1/auth/login', { nombreUsuario, clave }).pipe(
      tap(response => {
        if (version !== this.versionSesion) throw new Error('El ingreso ya no está vigente.');
        this.guardarToken(response);
        sessionStorage.setItem('indumotos_usuario', nombreUsuario.trim().toLowerCase());
      }),
      switchMap(response => this.loadAccess().pipe(map(() => response)))
    );
  }

  loadAccess(): Observable<AccessProfile> {
    const version = this.versionSesion;
    return this.http.get<AccessProfile>('/api/v1/auth/me').pipe(
      tap(profile => { if (version === this.versionSesion && !this.cerrada) this.access.set(profile); })
    );
  }

  can(codigo: string): boolean {
    return this.access()?.permisos.some(p => p.codigo === codigo && p.permitido) ?? false;
  }

  username(): string {
    return sessionStorage.getItem('indumotos_usuario') ?? '';
  }

  closeSession(): Observable<void> {
    return defer(() => {
      // Bloquea nuevas renovaciones antes de invalidar el acceso en el servidor.
      this.logout();
      return this.http.post<void>('/api/v1/auth/logout', {}, {
        withCredentials: true, headers: { 'X-Indumotos-Logout': '1' }
      }).pipe(catchError(() => of(undefined)));
    });
  }

  logout(notice = ''): void {
    ++this.versionSesion;
    this.cerrada = true;
    sessionStorage.setItem('indumotos_sesion_cerrada', '1');
    this.renovacion = undefined;
    sessionStorage.removeItem('indumotos_token');
    sessionStorage.removeItem('indumotos_expires_at');
    sessionStorage.removeItem('indumotos_usuario');
    this.tokenState.set('');
    this.access.set(null);
    this.sessionNotice.set(notice);
    this.cancelarRenovacion.next();
  }

  private guardarToken(response: LoginResponse): void {
    this.cerrada = false;
    sessionStorage.removeItem('indumotos_sesion_cerrada');
    this.sessionNotice.set('');
    sessionStorage.setItem('indumotos_token', response.accessToken);
    sessionStorage.setItem('indumotos_expires_at', String(Date.now() + response.expiresIn * 1000));
    this.tokenState.set(response.accessToken);
  }
}

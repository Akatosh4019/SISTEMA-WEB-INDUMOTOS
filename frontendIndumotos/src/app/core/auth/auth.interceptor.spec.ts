import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('Renovación de sesión', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    sessionStorage.removeItem('indumotos_token');
    sessionStorage.removeItem('indumotos_expires_at');
    sessionStorage.removeItem('indumotos_usuario');
    sessionStorage.removeItem('indumotos_sesion_cerrada');
  });

  it('renueva una sola vez y usa el JWT nuevo en las peticiones pendientes', () => {
    sessionStorage.setItem('indumotos_token', 'anterior');
    sessionStorage.setItem('indumotos_expires_at', String(Date.now() + 60_000));
    TestBed.configureTestingModule({providers:[
      provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), provideRouter([])
    ]});
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    let completadas = 0;
    auth.loadAccess().subscribe(() => completadas++);
    auth.loadAccess().subscribe(() => completadas++);
    const renovaciones = http.match('/api/v1/auth/refresh');
    expect(renovaciones).toHaveLength(1);
    expect(renovaciones[0].request.withCredentials).toBe(true);
    expect(renovaciones[0].request.headers.get('X-Indumotos-Refresh')).toBe('1');
    renovaciones[0].flush({accessToken:'nuevo',tokenType:'Bearer',expiresIn:900});
    const perfiles = http.match('/api/v1/auth/me');
    expect(perfiles).toHaveLength(2);
    perfiles.forEach(perfil => {
      expect(perfil.request.headers.get('Authorization')).toBe('Bearer nuevo');
      perfil.flush({usuarioId:1,nombreUsuario:'admin',rolCodigo:'ADMIN',permisos:[]});
    });
    expect(completadas).toBe(2);
    expect(auth.token()).toBe('nuevo');
    http.verify();
  });

  function prepararSesion(segundos=900) {
    sessionStorage.setItem('indumotos_token','anterior');
    sessionStorage.setItem('indumotos_expires_at',String(Date.now()+segundos*1000));
    TestBed.configureTestingModule({providers:[provideHttpClient(withInterceptors([authInterceptor])),provideHttpClientTesting(),provideRouter([])]});
    const auth=TestBed.inject(AuthService),http=TestBed.inject(HttpTestingController),router=TestBed.inject(Router);
    const navegar=vi.spyOn(router,'navigate').mockResolvedValue(true);
    return {auth,http,router,navegar};
  }
  it('cierra voluntariamente sin renovar ni mostrar advertencias, incluso cerca del vencimiento',()=>{
    const {auth,http,navegar}=prepararSesion(60);
    auth.closeSession().subscribe(()=>auth.irAlLogin());
    const cierre=http.expectOne('/api/v1/auth/logout');
    expect(cierre.request.headers.get('X-Indumotos-Logout')).toBe('1');expect(cierre.request.headers.has('Authorization')).toBe(false);expect(cierre.request.withCredentials).toBe(true);
    http.expectNone('/api/v1/auth/refresh');cierre.flush(null,{status:204,statusText:'No Content'});
    auth.ensureToken(true).subscribe(t=>expect(t).toBe(''));
    expect(auth.sessionNotice()).toBe('');expect(auth.token()).toBe('');expect(navegar).toHaveBeenCalledWith(['/login'],{queryParams:{}});http.verify();
  });
  it('redirige al login si falla la renovación del control de actividad sin ninguna petición protegida',()=>{
    const {auth,http,navegar}=prepararSesion(60);
    auth.ensureToken(true).subscribe();
    http.expectOne('/api/v1/auth/refresh').flush(null,{status:401,statusText:'Unauthorized'});
    expect(auth.token()).toBe('');expect(auth.sessionNotice()).toContain('terminó por seguridad');expect(navegar).toHaveBeenCalled();http.verify();
  });
  it('redirige al login y limpia el perfil al recibir un 401 en una petición protegida',()=>{
    const {auth,http,navegar}=prepararSesion();auth.loadAccess().subscribe({error:()=>{}});
    http.expectOne('/api/v1/auth/me').flush(null,{status:401,statusText:'Unauthorized'});
    expect(auth.access()).toBeNull();expect(auth.token()).toBe('');expect(auth.sessionNotice()).toContain('terminó por seguridad');expect(navegar).toHaveBeenCalled();http.verify();
  });
  it('un 401 tardío no convierte el cierre voluntario en un aviso de sesión vencida',()=>{
    const {auth,http}=prepararSesion();auth.loadAccess().subscribe({error:()=>{}});const pendiente=http.expectOne('/api/v1/auth/me');
    auth.closeSession().subscribe();http.expectOne('/api/v1/auth/logout').flush(null,{status:204,statusText:'No Content'});
    pendiente.flush(null,{status:401,statusText:'Unauthorized'});
    expect(auth.sessionNotice()).toBe('');expect(auth.token()).toBe('');http.verify();
  });
  it('cancela la renovación pendiente al salir y no la vuelve a iniciar',()=>{
    const {auth,http}=prepararSesion(60);auth.ensureToken().subscribe();const pendiente=http.expectOne('/api/v1/auth/refresh');
    auth.closeSession().subscribe();expect(pendiente.cancelled).toBe(true);http.expectOne('/api/v1/auth/logout').flush(null,{status:204,statusText:'No Content'});
    auth.ensureToken(true).subscribe(t=>expect(t).toBe(''));expect(auth.sessionNotice()).toBe('');http.verify();
  });
  it('un perfil tardío no restablece el acceso después de salir',()=>{
    const {auth,http}=prepararSesion();auth.loadAccess().subscribe();const perfil=http.expectOne('/api/v1/auth/me');auth.logout();
    perfil.flush({usuarioId:1,nombreUsuario:'admin',rolCodigo:'ADMIN',permisos:[]});expect(auth.access()).toBeNull();http.verify();
  });
  it('conserva el cierre al recargar y permite una nueva sesión después de ingresar correctamente',()=>{
    const {auth,http}=prepararSesion();auth.logout();
    const recargado=TestBed.runInInjectionContext(()=>new AuthService());recargado.ensureToken().subscribe(t=>expect(t).toBe(''));http.expectNone('/api/v1/auth/refresh');
    auth.login('miguel','clave').subscribe();http.expectOne('/api/v1/auth/login').flush({accessToken:'nuevo',tokenType:'Bearer',expiresIn:900});
    http.expectOne('/api/v1/auth/me').flush({usuarioId:3,nombreUsuario:'miguel',rolCodigo:'INVENTARIOS',permisos:[]});
    expect(auth.token()).toBe('nuevo');expect(auth.sesionCerrada()).toBe(false);expect(auth.sessionNotice()).toBe('');http.verify();
  });
  it('un cierre ya invalidado en el servidor vuelve al login sin un aviso de vencimiento',()=>{
    const {auth,http,navegar}=prepararSesion();auth.closeSession().subscribe(()=>auth.irAlLogin());
    http.expectOne('/api/v1/auth/logout').flush(null,{status:401,statusText:'Unauthorized'});
    expect(auth.sessionNotice()).toBe('');expect(auth.sesionCerrada()).toBe(true);expect(navegar).toHaveBeenCalledWith(['/login'],{queryParams:{}});http.expectNone('/api/v1/auth/refresh');http.verify();
  });
  it('permite cerrar una sesión con el pase vencido sin intentar renovarlo',()=>{
    const {auth,http}=prepararSesion(-1);auth.closeSession().subscribe();
    const cierre=http.expectOne('/api/v1/auth/logout');expect(cierre.request.headers.get('X-Indumotos-Logout')).toBe('1');expect(cierre.request.headers.has('Authorization')).toBe(false);
    cierre.flush(null,{status:204,statusText:'No Content'});http.expectNone('/api/v1/auth/refresh');expect(auth.sessionNotice()).toBe('');http.verify();
  });
});

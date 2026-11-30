import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { CLAVE_RECORDAR_USUARIO, LoginPage } from './login.page';

describe('LoginPage', () => {
  it('muestra y oculta la contraseña con el botón del ojo', () => {
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const clave = root.querySelector<HTMLInputElement>('#clave')!;
    const ojo = root.querySelector<HTMLButtonElement>('.password-toggle')!;
    expect(clave.type).toBe('password');
    expect(ojo.getAttribute('aria-label')).toBe('Mostrar contraseña');

    ojo.click(); fixture.detectChanges();
    expect(clave.type).toBe('text');
    expect(ojo.getAttribute('aria-label')).toBe('Ocultar contraseña');

    ojo.click(); fixture.detectChanges();
    expect(clave.type).toBe('password');
  });
});

describe('LoginPage: ayuda, errores y seguridad', () => {
  function crear(volver?: string) {
    const ruta = { snapshot: { queryParamMap: convertToParamMap(volver ? { volver } : {}) } };
    TestBed.configureTestingModule({ imports: [LoginPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: ActivatedRoute, useValue: ruta }] });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, http: TestBed.inject(HttpTestingController), navegar,
      el: fixture.nativeElement as HTMLElement };
  }
  beforeEach(() => localStorage.removeItem(CLAVE_RECORDAR_USUARIO));

  it('no muestra el botón de modo claro/oscuro y el botón Ingresar siempre está activo', () => {
    const { el } = crear();
    expect(el.querySelector('app-theme-toggle')).toBeNull();
    expect((el.querySelector('button[type="submit"]') as HTMLButtonElement).disabled).toBe(false);
  });

  it('marca los campos vacíos al intentar ingresar, sin llamar al servidor', () => {
    const { fixture, page, http, el } = crear();
    page.entrar(); fixture.detectChanges();
    expect(el.querySelector('#errorUsuario')?.textContent).toContain('nombre de usuario');
    expect(el.querySelector('#errorClave')?.textContent).toContain('contraseña');
    http.expectNone('/api/v1/auth/login');
  });

  it('muestra la ayuda de "¿Olvidaste tu contraseña?"', () => {
    const { fixture, el } = crear();
    (el.querySelector('.link-button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(el.querySelector('#ayudaClave')?.textContent).toContain('contraseña temporal');
    expect(el.querySelector('#ayudaClave')?.textContent).toContain('soporte técnico');
  });

  it('avisa cuando Bloq Mayús está activado', () => {
    const { fixture, page, el } = crear();
    page.revisarMayusculas({ getModifierState: (k: string) => k === 'CapsLock' } as unknown as KeyboardEvent);
    fixture.detectChanges();
    expect(el.querySelector('#avisoMayusculas')?.textContent).toContain('Bloq Mayús');
  });

  it('muestra el mensaje del servidor cuando hay demasiados intentos y limpia la contraseña', () => {
    const { page, http } = crear();
    page.nombreUsuario = 'ana'; page.clave = 'incorrecta';
    page.entrar();
    http.expectOne('/api/v1/auth/login').flush({ error: 'Demasiados intentos. Espera 5 minutos o pide ayuda a Administración.' },
      { status: 429, statusText: 'Too Many Requests' });
    expect(page.error()).toContain('Espera 5 minutos');
    expect(page.clave).toBe('');
  });

  it('sin conexión explica que no hay servidor', () => {
    const { page, http } = crear();
    page.nombreUsuario = 'ana'; page.clave = 'x';
    page.entrar();
    http.expectOne('/api/v1/auth/login').error(new ProgressEvent('error'), { status: 0 });
    expect(page.error()).toContain('No hay conexión');
  });

  it('recuerda solo el usuario y vuelve a la pantalla donde estaba', () => {
    const { page, http, navegar } = crear('/app/inventario?chasis=042');
    page.nombreUsuario = 'Ana'; page.clave = 'ClaveSegura12345'; page.recordar = true;
    page.entrar();
    http.expectOne('/api/v1/auth/login').flush({ accessToken: 't', tokenType: 'Bearer', expiresIn: 900 });
    http.expectOne('/api/v1/auth/me').flush({ usuarioId: 1, nombreUsuario: 'ana', rolCodigo: 'ADMIN', permisos: [] });
    expect(localStorage.getItem(CLAVE_RECORDAR_USUARIO)).toBe('ana');
    expect(JSON.stringify(localStorage)).not.toContain('ClaveSegura12345');
    expect(navegar).toHaveBeenCalledWith('/app/inventario?chasis=042');
  });
});

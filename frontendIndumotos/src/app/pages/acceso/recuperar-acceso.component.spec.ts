import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecuperarAccesoComponent } from './recuperar-acceso.component';

describe('Recuperar acceso', () => {
  function crear(correo: boolean) {
    TestBed.configureTestingModule({ imports: [RecuperarAccesoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(RecuperarAccesoComponent);
    fixture.componentRef.setInput('usuario', 'miguel');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/auth/recuperacion/disponible').flush({ correo });
    fixture.detectChanges();
    return { fixture, page: fixture.componentInstance, http, el: fixture.nativeElement as HTMLElement };
  }

  it('el trabajador envía usuario y DNI y ve el mensaje genérico', () => {
    const { fixture, page, http, el } = crear(false);
    expect(page.usuarioTexto).toBe('miguel');
    expect(el.textContent).toContain('soporte técnico');
    expect(el.textContent).not.toContain('Ya tengo un código');
    page.documento = '75711318';
    page.solicitar();
    const req = http.expectOne('/api/v1/auth/recuperacion/solicitar');
    expect(req.request.body).toEqual({ usuario: 'miguel', documento: '75711318' });
    req.flush({ mensaje: 'Si los datos son correctos, ya está en camino.' }, { status: 202, statusText: 'Accepted' });
    fixture.detectChanges();
    expect(page.paso()).toBe('enviado');
    expect(el.textContent).toContain('Si los datos son correctos');
  });

  it('con correo configurado permite usar el código y valida antes de enviar', () => {
    const { fixture, page, http, el } = crear(true);
    expect(el.textContent).toContain('Ya tengo un código');
    page.irACodigo(); fixture.detectChanges();
    page.codigo = '12345'; page.confirmar();
    expect(page.error()).toContain('6 dígitos');
    page.codigo = '123 456'; page.claveNueva = 'Clave-NuevaSegura1'; page.claveConfirmar = 'otra';
    page.confirmar();
    expect(page.error()).toContain('no coinciden');
    http.expectNone('/api/v1/auth/recuperacion/confirmar');
    page.claveConfirmar = 'Clave-NuevaSegura1';
    page.confirmar();
    const req = http.expectOne('/api/v1/auth/recuperacion/confirmar');
    expect(req.request.body).toEqual({ usuario: 'miguel', codigo: '123456', claveNueva: 'Clave-NuevaSegura1' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(page.paso()).toBe('listo');
    expect(page.claveNueva).toBe('');
  });

  it('muestra el mensaje del servidor si el código no sirve o hay demasiadas solicitudes', () => {
    const { page, http } = crear(true);
    page.solicitar();
    http.expectOne('/api/v1/auth/recuperacion/solicitar').flush({ error: 'Hiciste varias solicitudes seguidas.' },
      { status: 429, statusText: 'Too Many Requests' });
    expect(page.error()).toContain('varias solicitudes');
  });
});

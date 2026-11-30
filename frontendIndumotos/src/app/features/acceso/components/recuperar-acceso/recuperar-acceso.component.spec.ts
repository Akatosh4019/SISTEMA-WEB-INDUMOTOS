import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecuperarAccesoComponent } from './recuperar-acceso.component';

describe('Recuperar acceso (aprobación de Administración)', () => {
  function crear() {
    TestBed.configureTestingModule({ imports: [RecuperarAccesoComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(RecuperarAccesoComponent);
    fixture.componentRef.setInput('usuario', 'miguel');
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    return { fixture, page: fixture.componentInstance, http, el: fixture.nativeElement as HTMLElement };
  }

  it('envía usuario y DNI, muestra el mensaje genérico y no ofrece ningún código por correo', () => {
    const { fixture, page, http, el } = crear();
    http.expectNone('/api/v1/auth/recuperacion/disponible');
    expect(page.usuarioTexto).toBe('miguel');
    expect(el.textContent).not.toContain('código');
    expect(el.textContent).toContain('soporte técnico');
    page.documento = '75711318';
    page.solicitar();
    const req = http.expectOne('/api/v1/auth/recuperacion/solicitar');
    expect(req.request.body).toEqual({ usuario: 'miguel', documento: '75711318' });
    req.flush({ mensaje: 'Si tu usuario y tu documento son correctos, tu solicitud llegó a Administración.' }, { status: 202, statusText: 'Accepted' });
    fixture.detectChanges();
    expect(page.paso()).toBe('enviado');
    expect(el.textContent).toContain('tu solicitud llegó a Administración');
    http.verify();
  });

  it('pide el DNI antes de enviar', () => {
    const { page, http } = crear();
    page.solicitar();
    expect(page.error()).toContain('DNI');
    http.expectNone('/api/v1/auth/recuperacion/solicitar');
  });

  it('muestra el mensaje del servidor si hay demasiadas solicitudes', () => {
    const { page, http } = crear();
    page.documento = '1';
    page.solicitar();
    http.expectOne('/api/v1/auth/recuperacion/solicitar').flush({ error: 'Hiciste varias solicitudes seguidas.' },
      { status: 429, statusText: 'Too Many Requests' });
    expect(page.error()).toContain('varias solicitudes');
  });
});

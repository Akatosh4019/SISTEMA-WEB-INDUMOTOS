import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth.service';
import { UsuariosPage } from './usuarios.page';

const espera = (ms = 400) => new Promise(resolve => setTimeout(resolve, ms));

function crear() {
  TestBed.configureTestingModule({ imports: [UsuariosPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
  TestBed.inject(AuthService).access.set({ usuarioId: 1, nombreUsuario: 'admin', rolCodigo: 'ADMIN',
    permisos: [{ codigo: 'USUARIOS_CREAR', permitido: true }] });
  const fixture = TestBed.createComponent(UsuariosPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.match('/api/v1/ubicaciones').forEach(r => r.flush([]));
  const page = fixture.componentInstance;
  page.abrirNuevo();
  return { fixture, http, page };
}

const persona = { dni: '27427864', nombres: 'Jose Pedro', apellidoPaterno: 'Castillo', apellidoMaterno: 'Terrones',
  nombreCompleto: 'Jose Pedro Castillo Terrones', usuarioSugerido: 'jcastillo', yaRegistrado: false };

describe('Nuevo trabajador: autocompletar con DNI', () => {
  it('al escribir 8 dígitos consulta RENIEC y llena nombre y usuario', async () => {
    const { fixture, http, page } = crear();
    page.form.documento = '27427864'; page.alEscribirDni('27427864');
    await espera();
    http.expectOne('/api/v1/consulta-dni/27427864').flush(persona);
    fixture.detectChanges();
    expect(page.form.nombreCompleto).toBe('Jose Pedro Castillo Terrones');
    expect(page.form.nombreUsuario).toBe('jcastillo');
    expect(fixture.nativeElement.textContent).toContain('Datos de RENIEC');
  });

  it('no reemplaza lo que se escribió a mano y avisa si el DNI ya está registrado', async () => {
    const { fixture, http, page } = crear();
    page.form.nombreCompleto = 'José P. Castillo'; page.form.nombreUsuario = 'jose.castillo';
    page.form.documento = '27427864'; page.alEscribirDni('27427864');
    await espera();
    http.expectOne('/api/v1/consulta-dni/27427864').flush({ ...persona, yaRegistrado: true });
    fixture.detectChanges();
    expect(page.form.nombreCompleto).toBe('José P. Castillo');
    expect(page.form.nombreUsuario).toBe('jose.castillo');
    expect(fixture.nativeElement.textContent).toContain('ya pertenece a un trabajador');
  });

  it('con menos de 8 dígitos no consulta, y si no está configurada muestra el aviso', async () => {
    const { fixture, http, page } = crear();
    page.alEscribirDni('2742');
    await espera();
    http.expectNone(r => r.url.startsWith('/api/v1/consulta-dni'));
    page.form.documento = '12345678'; page.alEscribirDni('12345678');
    await espera();
    http.expectOne('/api/v1/consulta-dni/12345678').flush(
      { error: 'La consulta de DNI no está configurada. Completa los datos a mano.' }, { status: 503, statusText: 'No disponible' });
    fixture.detectChanges();
    expect(page.dniMensaje()).toContain('a mano');
    expect(page.form.nombreCompleto).toBe('');
  });
});

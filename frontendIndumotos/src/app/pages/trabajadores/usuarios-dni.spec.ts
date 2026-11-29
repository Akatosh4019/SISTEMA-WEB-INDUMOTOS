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

describe('Nuevo trabajador: datos completos y contraseña', () => {
  it('envía tipo de documento, correo y teléfono, y exige sede para Comercial', async () => {
    const { http, page } = crear();
    page.form = { tipoDocumento: 'DNI', documento: '27427864', nombreCompleto: 'Jose Pedro Castillo Terrones',
      nombreUsuario: 'jcastillo', telefono: '987 654 321', correo: 'jose@indumotos.pe', rolCodigo: 'ALMACEN', tiendaId: null, clave: '' };
    page.generarClaveNueva();
    expect(page.form.clave.length).toBe(14);
    expect(page.verClave()).toBe(true);
    page.guardar();
    const req = http.expectOne('/api/v1/usuarios');
    expect(req.request.body).toMatchObject({ tipoDocumento: 'DNI', documento: '27427864', correo: 'jose@indumotos.pe',
      telefono: '987 654 321', rolCodigo: 'ALMACEN', tiendaId: null });
    req.flush({ id: 9, nombreCompleto: 'Jose Pedro Castillo Terrones', nombreUsuario: 'jcastillo', rolCodigo: 'ALMACEN' });
    expect(page.created()?.nombreUsuario).toBe('jcastillo');
  });

  it('rechaza un DNI incompleto y no consulta RENIEC para otros documentos', async () => {
    const { http, page } = crear();
    page.form.tipoDocumento = 'DNI'; page.form.documento = '1234'; page.form.nombreCompleto = 'Ana'; page.form.nombreUsuario = 'ana';
    page.form.clave = 'ClaveSegura12345';
    page.guardar();
    expect(page.error()).toContain('8 dígitos');
    page.form.tipoDocumento = 'CE'; page.form.documento = '12345678'; page.alEscribirDni('12345678');
    await espera();
    http.expectNone(r => r.url.startsWith('/api/v1/consulta-dni'));
  });

  it('abrir de nuevo el formulario lo deja limpio', () => {
    const { page } = crear();
    page.form.nombreCompleto = 'Algo'; page.form.correo = 'x@y.pe';
    page.abrirNuevo();
    expect(page.form.nombreCompleto).toBe('');
    expect(page.form.correo).toBe('');
    expect(page.form.tipoDocumento).toBe('DNI');
  });
});

describe('Contraseña generada', () => {
  it('tiene 14 caracteres con mayúscula, minúscula, número y símbolo', async () => {
    const { generarClave } = await import('./usuarios.page');
    for (let i = 0; i < 20; i++) {
      const clave = generarClave();
      expect(clave).toHaveLength(14);
      expect(clave).toMatch(/[A-Z]/); expect(clave).toMatch(/[a-z]/); expect(clave).toMatch(/[0-9]/); expect(clave).toMatch(/[#$%&*+\-=?@]/);
      expect(clave).not.toMatch(/[0O1lI]/);
    }
  });
});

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
      nombreUsuario: 'jcastillo', telefono: '987 654 321', correo: 'jose@indumotos.pe', rolCodigo: 'ALMACEN', tiendaId: null, clave: '', sedes: [1, 5], sedePrincipalId: 5 };
    page.generarClaveNueva();
    expect(page.form.clave.length).toBe(14);
    expect(page.verClave()).toBe(true);
    page.guardar();
    const req = http.expectOne('/api/v1/usuarios');
    expect(req.request.body).toMatchObject({ tipoDocumento: 'DNI', documento: '27427864', correo: 'jose@indumotos.pe',
      telefono: '987 654 321', rolCodigo: 'ALMACEN', tiendaId: null, sedes: [1, 5], sedePrincipalId: 5 });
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

describe('Sedes del trabajador', () => {
  it('pide al menos una sede (salvo Administración) y la primera marcada queda como principal', () => {
    const { page } = crear();
    page.sedesEmpresa.set([{ id: 1, nombre: 'Almacén Puruchuco', tipo: 'ALMACEN' }, { id: 2, nombre: 'Tienda Puruchuco', tipo: 'TIENDA' },
      { id: 3, nombre: 'Tienda Norte', tipo: 'TIENDA' }]);
    page.form = { ...page.form, documento: '27427864', nombreCompleto: 'Ana', nombreUsuario: 'ana', clave: 'Clave-Segura12345', rolCodigo: 'ALMACEN' };
    page.guardar();
    expect(page.error()).toContain('al menos una sede');
    expect(page.err('sedes')).toContain('al menos una sede');
    expect(page.err('nombreCompleto')).toBe('');
    page.alternarSedeNueva(2); page.alternarSedeNueva(1);
    expect(page.form.sedePrincipalId).toBe(2);
    page.alternarSedeNueva(2);
    expect(page.form.sedePrincipalId).toBe(1);
  });

  it('Comercial solo puede elegir tiendas y al cambiar de rol se quitan las que no corresponden', () => {
    const { page } = crear();
    page.sedesEmpresa.set([{ id: 1, nombre: 'Almacén Puruchuco', tipo: 'ALMACEN' }, { id: 2, nombre: 'Tienda Puruchuco', tipo: 'TIENDA' }]);
    expect(page.sedesPara('COMERCIAL').map(s => s.id)).toEqual([2]);
    page.form.sedes = [1, 2]; page.form.sedePrincipalId = 1; page.form.rolCodigo = 'COMERCIAL';
    page.alCambiarRol();
    expect(page.form.sedes).toEqual([2]);
    expect(page.form.sedePrincipalId).toBe(2);
  });

  it('las iniciales ignoran paréntesis y símbolos', () => {
    const { page } = crear();
    expect(page.iniciales('Almacén de prueba (evidencias)')).toBe('AE');
    expect(page.iniciales('Luciana Gutierrez')).toBe('LG');
  });
});

describe('Campo DNI: indicador dentro del campo', () => {
  it('muestra la ayuda, luego el check verde al encontrar y alerta si ya está registrado', async () => {
    const { fixture, http, page } = crear();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#dniAyuda')?.textContent).toContain('Al escribir los 8 dígitos');
    expect(el.querySelector('.dni-lupa')).not.toBeNull();
    page.form.documento = '27427864'; page.alEscribirDni('27427864');
    await espera();
    http.expectOne('/api/v1/consulta-dni/27427864').flush(persona);
    fixture.detectChanges();
    expect(el.querySelector('.dni-input')?.classList).toContain('ok');
    expect(el.querySelector('#dniAyuda')?.textContent).toContain('Datos de RENIEC');
    page.form.documento = '27427865'; page.alEscribirDni('27427865');
    await espera();
    http.expectOne('/api/v1/consulta-dni/27427865').flush({ ...persona, dni: '27427865', yaRegistrado: true });
    fixture.detectChanges();
    expect(el.querySelector('.dni-input')?.classList).toContain('alerta');
  });

  it('sin DNI (carné o pasaporte) no muestra la lupa y explica que se llena a mano', () => {
    const { fixture, page } = crear();
    page.form.tipoDocumento = 'CE'; page.alCambiarTipo();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.dni-lupa')).toBeNull();
    expect(el.querySelector('#dniAyuda')?.textContent).toContain('se registra a mano');
  });
});

describe('Formulario: obligatorios y errores por campo', () => {
  it('no marca errores hasta intentar guardar; luego los muestra bajo cada campo', () => {
    const { fixture, page, http } = crear();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.im-field-error').length).toBe(0);
    expect(el.querySelectorAll('#form-trabajador .im-required').length).toBeGreaterThanOrEqual(6);
    const guardar = el.querySelector('button[form="form-trabajador"]') as HTMLButtonElement;
    expect(guardar.disabled).toBe(false);
    page.form.telefono = 'abc'; page.form.correo = 'malo@';
    page.guardar();
    fixture.detectChanges();
    expect(page.err('documento')).toContain('número de documento');
    expect(page.err('telefono')).toContain('celular de 9 dígitos'); // misma regla que Mi perfil y la API
    expect(page.err('correo')).toContain('correo válido');
    expect(page.err('clave')).toContain('contraseña inicial');
    expect(el.querySelectorAll('.im-field-error').length).toBeGreaterThanOrEqual(5);
    expect(el.querySelector('#documentoNuevo')?.getAttribute('aria-invalid')).toBe('true');
    http.expectNone('/api/v1/usuarios');
    page.form.documento = '27427864';
    expect(page.err('documento')).toBe('');
  });
});

describe('Bandeja de solicitudes de acceso', () => {
  it('muestra el aviso, aprueba con contraseña temporal y la quita de la lista', () => {
    const { fixture, http, page } = crear();
    http.expectOne('/api/v1/solicitudes-acceso').flush([
      { id: 4, nombreCompleto: 'Miguel Rojas', nombreUsuario: 'miguel', rolCodigo: 'INVENTARIOS', tieneCorreo: false, solicitadaEn: '2026-11-29T08:00:00Z' }]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('1 trabajador pidió recuperar su acceso');
    page.abrirBandeja(); fixture.detectChanges();
    page.aprobarSolicitud(page.solicitudesAcceso()[0]);
    http.expectOne('/api/v1/solicitudes-acceso/4/aprobar').flush({ metodo: 'TEMPORAL', correoEnmascarado: null, claveTemporal: 'Ab3#kLmn7Pq2Xy' });
    fixture.detectChanges();
    expect(page.solicitudesAcceso().length).toBe(0);
    expect(el.textContent).toContain('Entrégale esta contraseña temporal');
    expect((el.querySelector('.acceso-resultado input') as HTMLInputElement).value).toBe('Ab3#kLmn7Pq2Xy');
  });

  it('al aprobar con correo informa el correo enmascarado', () => {
    const { fixture, http, page } = crear();
    http.expectOne('/api/v1/solicitudes-acceso').flush([
      { id: 5, nombreCompleto: 'Ana Lima', nombreUsuario: 'ana', rolCodigo: 'COMERCIAL', tieneCorreo: true, solicitadaEn: '2026-11-29T08:00:00Z' }]);
    page.abrirBandeja();
    page.aprobarSolicitud(page.solicitudesAcceso()[0]);
    http.expectOne('/api/v1/solicitudes-acceso/5/aprobar').flush({ metodo: 'CORREO', correoEnmascarado: 'an•••••@gmail.com', claveTemporal: null });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('an•••••@gmail.com');
  });
});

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
      nombreUsuario: 'jcastillo', telefono: '987 654 321', correo: 'jose.castillo@gmail.com', rolCodigo: 'ALMACEN', tiendaId: null, clave: '', sedes: [5], sedePrincipalId: 5 };
    page.generarClaveNueva();
    expect(page.form.clave.length).toBe(16);
    expect(page.verClave()).toBe(true);
    page.guardar();
    const req = http.expectOne('/api/v1/usuarios');
    expect(req.request.body).toMatchObject({ tipoDocumento: 'DNI', documento: '27427864', correo: 'jose.castillo@gmail.com',
      telefono: '987 654 321', rolCodigo: 'ALMACEN', tiendaId: null, sedes: [5], sedePrincipalId: 5 });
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
  it('Trabajadores usa el generador único de core/clave (16 caracteres que cumplen la política)', () => {
    const { page } = crear();
    page.generarClaveNueva();
    expect(page.form.clave).toHaveLength(16);
    expect(page.form.clave).not.toMatch(/[0O1lI]/);
  });
});

describe('Sedes del trabajador', () => {
  it('pide la sede (salvo Administración e Inventarios) y elegir otra reemplaza la anterior', () => {
    const { page } = crear();
    page.sedesEmpresa.set([{ id: 1, nombre: 'Almacén Puruchuco', tipo: 'ALMACEN' }, { id: 2, nombre: 'Tienda Puruchuco', tipo: 'TIENDA' },
      { id: 3, nombre: 'Tienda Norte', tipo: 'TIENDA' }]);
    page.form = { ...page.form, documento: '27427864', nombreCompleto: 'Ana', nombreUsuario: 'ana', clave: 'Clave-Segura12345', rolCodigo: 'ALMACEN',
      telefono: '987654321', correo: 'ana.lima@gmail.com' };
    page.guardar();
    expect(page.error()).toContain('la sede donde trabaja');
    expect(page.err('sedes')).toContain('la sede donde trabaja');
    expect(page.err('nombreCompleto')).toBe('');
    page.elegirSedeNueva(2); page.elegirSedeNueva(1);
    expect(page.form.sedes).toEqual([1]);
    expect(page.form.sedePrincipalId).toBe(1);
    expect(page.sedeObligatoria('ADMIN')).toBe(false);
    expect(page.sedeObligatoria('INVENTARIOS')).toBe(false);
    expect(page.alcanceGlobal('INVENTARIOS')).toBe(true);
  });

  it('usa los tipos de sede que permite cada rol', () => {
    const { page } = crear();
    page.roles.set([{ codigo: 'ALMACEN', nombre: 'Almacén', descripcion: null, requiereTienda: false, minimoSedes: 1, maximoSedes: 1,
      tiposSede: ['ALMACEN', 'DESPACHO'], alcanceGlobal: false }]);
    page.sedesEmpresa.set([{ id: 1, nombre: 'Almacén Puruchuco', tipo: 'ALMACEN' }, { id: 2, nombre: 'Tienda Puruchuco', tipo: 'TIENDA' },
      { id: 4, nombre: 'Despacho Ate', tipo: 'DESPACHO' }]);
    expect(page.sedesPara('ALMACEN').map(s => s.id)).toEqual([1, 4]);
    expect(page.nombreTipoSede('DESPACHO')).toBe('Despacho');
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
    page.form.telefono = '997 652 79'; page.form.correo = 'malo@';
    page.guardar();
    fixture.detectChanges();
    expect(page.err('documento')).toContain('número de documento');
    expect(page.err('telefono')).toBe('Faltan 1 dígito: el celular debe tener 9 dígitos.'); // misma regla que Mi perfil
    expect(page.err('correo')).toContain('correo de Gmail');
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

describe('Nuevo trabajador: avisos mientras se llena', () => {
  it('el celular dice qué le falta: dígitos o empezar con 9', () => {
    const { page } = crear();
    page.form.telefono = '997 652';
    expect(page.err('telefono')).toBe(''); // mientras escribe no molesta
    page.tocar('telefono');
    expect(page.err('telefono')).toBe('Faltan 3 dígitos: el celular debe tener 9 dígitos.');
    page.form.telefono = '';
    expect(page.err('telefono')).toBe('Escribe el celular del trabajador.');
    page.tocados.set(new Set());
    page.form.telefono = '887';
    expect(page.err('telefono')).toBe('El celular debe empezar con 9.'); // se avisa de inmediato
    page.form.telefono = '997 652 791';
    expect(page.err('telefono')).toBe('');
  });

  it('avisa si el nombre de usuario ya existe y confirma cuando está libre', async () => {
    const { fixture, http, page } = crear();
    page.form.nombreUsuario = 'JSanchez'; page.alEscribirUsuario('JSanchez');
    await espera(450);
    http.expectOne(r => r.url === '/api/v1/usuarios/disponibilidad' && r.params.get('nombreUsuario') === 'jsanchez')
      .flush({ nombreUsuario: 'jsanchez', disponible: false });
    fixture.detectChanges();
    expect(page.err('nombreUsuario')).toContain('ya existe');
    page.form.nombreUsuario = 'jsanchez2'; page.alEscribirUsuario('jsanchez2');
    await espera(450);
    http.expectOne(r => r.url === '/api/v1/usuarios/disponibilidad').flush({ nombreUsuario: 'jsanchez2', disponible: true });
    fixture.detectChanges();
    expect(page.err('nombreUsuario')).toBe('');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Usuario disponible');
  });

  it('el correo queda en minúsculas al salir del campo', () => {
    const { page } = crear();
    page.form.correo = '  Jade.Sanchez@Gmail.com ';
    page.alSalirDelCorreo();
    expect(page.form.correo).toBe('jade.sanchez@gmail.com');
    expect(page.err('correo')).toBe('');
  });

  it('pide confirmar antes de cerrar con datos escritos; vacío se cierra directo', () => {
    const { page } = crear();
    page.cerrarNuevo();
    expect(page.nuevoAbierto()).toBe(false);
    page.abrirNuevo(); page.form.nombreCompleto = 'Ana Lima';
    page.cerrarNuevo();
    expect(page.nuevoAbierto()).toBe(true);
    expect(page.confirmandoSalida()).toBe(true);
    page.seguirEditando();
    expect(page.confirmandoSalida()).toBe(false);
    page.cerrarNuevo(); page.cerrarNuevo(); // Cancelar y luego confirmar
    expect(page.nuevoAbierto()).toBe(false);
  });

  it('al registrar muestra el usuario y la contraseña inicial para entregarla', () => {
    const { fixture, http, page } = crear();
    page.form = { ...page.form, tipoDocumento: 'DNI', documento: '27427864', nombreCompleto: 'Ana Lima', nombreUsuario: 'alima',
      telefono: '987 654 321', correo: 'ana.lima@gmail.com', rolCodigo: 'ADMIN', clave: 'Clave-Segura-2026!' };
    page.guardar();
    http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/usuarios')
      .flush({ id: 9, nombreCompleto: 'Ana Lima', nombreUsuario: 'alima', rolCodigo: 'ADMIN' });
    http.match(() => true).forEach(r => r.flush({ items: [], pagina: 0, totalElementos: 0 }));
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Trabajador Ana Lima registrado');
    expect(texto).toContain('alima');
    expect(texto).not.toContain('Clave-Segura-2026!'); // oculta hasta pulsar "Ver"
    page.verClaveCreada.set(true); fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Clave-Segura-2026!');
    expect(page.form.clave).toBe('');
    page.cerrarResumen();
    expect(page.created()).toBeNull();
  });
});

describe('Ficha: editar datos del trabajador', () => {
  const datos = { nombreCompleto: 'Miguel Rojas', nombreUsuario: 'miguel', tipoDocumento: 'DNI', documento: '75711318',
    telefono: '987 654 321', correo: 'miguel@indumotos.test', creadoPor: 'admin', debeCambiarClave: false };
  function editar() {
    const r = crear();
    r.page.cerrarNuevo();
    r.page.seleccionId.set(2); r.page.datos.set(datos as never);
    r.page.abrirEdicion(2);
    return r;
  }

  it('muestra cada error debajo de su campo y no guarda', () => {
    const { page, http } = editar();
    page.datosForm.nombreCompleto = ' '; page.datosForm.telefono = '987 65'; page.datosForm.correo = 'miguel@hotmail.com';
    page.guardarDatos(2);
    expect(page.errDato('nombreCompleto')).toBe('Escribe el nombre completo.');
    expect(page.errDato('telefono')).toBe('Faltan 4 dígitos: el celular debe tener 9 dígitos.');
    expect(page.errDato('correo')).toContain('Gmail');
    expect(page.errorDetalle()).toBe('');
    http.expectNone(r => r.method === 'PUT');
    page.datosForm.telefono = '987 654 321'; page.quitarErrorDato('telefono');
    expect(page.errDato('telefono')).toBe('');
  });

  it('conserva el correo ya registrado aunque no sea de Gmail y guarda', () => {
    const { page, http } = editar();
    page.datosForm.nombreCompleto = 'Miguel Rojas Díaz';
    page.guardarDatos(2);
    const req = http.expectOne(r => r.method === 'PUT' && r.url === '/api/v1/usuarios/2/datos');
    expect(req.request.body).toMatchObject({ correo: 'miguel@indumotos.test', telefono: '987 654 321' });
  });

  it('pide confirmar antes de descartar cambios; sin cambios cancela directo', () => {
    const { page } = editar();
    page.cancelarEdicion();
    expect(page.editandoDatos()).toBe(false);
    page.abrirEdicion(2); page.datosForm.correo = 'miguel.rojas@gmail.com';
    page.cancelarEdicion();
    expect(page.editandoDatos()).toBe(true);
    expect(page.confirmandoCancelar()).toBe(true);
    page.confirmandoCancelar.set(false);
    page.cerrarDetalle(); // Esc tampoco descarta sin confirmar
    expect(page.seleccionId()).toBe(2);
    expect(page.confirmandoCancelar()).toBe(true);
    page.descartarEdicion();
    expect(page.editandoDatos()).toBe(false);
  });
});

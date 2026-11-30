import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../core/auth/auth.service';
import { PerfilModalComponent } from './perfil-modal.component';

interface PerfilPrueba { nombreCompleto: string; nombreUsuario: string; rolCodigo: string; rolNombre: string; estado: string;
  tiendaNombre: string | null; documento: string | null; telefono: string | null; creadoEn: string; actualizadoEn: string;
  claveActualizadaEn?: string | null; claveTemporalVence?: string | null; debeCambiarClave?: boolean; tipoDocumento?: string | null; }

const base = { estado: 'ACTIVO', creadoEn: '2026-11-01T00:00:00Z', actualizadoEn: '2026-11-01T00:00:00Z' };
const PERFILES: Record<string, PerfilPrueba> = {
  comercial: { ...base, nombreCompleto: 'María Ramos Quispe', nombreUsuario: 'mramos', rolCodigo: 'COMERCIAL', rolNombre: 'Comercial',
    tiendaNombre: 'Tienda Puruchuco', tipoDocumento: 'DNI', documento: '45871236', telefono: null },
  admin: { ...base, nombreCompleto: 'Administrador inicial', nombreUsuario: 'admin', rolCodigo: 'ADMIN', rolNombre: 'Administrador',
    tiendaNombre: null, documento: null, telefono: '987 654 321' },
  almacen: { ...base, nombreCompleto: 'Carlos Mendoza Ríos', nombreUsuario: 'cmendoza', rolCodigo: 'ALMACEN', rolNombre: 'Almacén',
    tiendaNombre: null, documento: '46218357', telefono: '912 345 678' },
  vitrina: { ...base, nombreCompleto: 'Mostrador Puruchuco', nombreUsuario: 'vitrina.puruchuco', rolCodigo: 'VITRINA', rolNombre: 'Vitrina',
    tiendaNombre: 'Tienda Puruchuco', documento: null, telefono: null }
};

function abrir(perfil: PerfilPrueba) {
  TestBed.configureTestingModule({ imports: [PerfilModalComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const auth = TestBed.inject(AuthService);
  auth.access.set({ usuarioId: 1, nombreUsuario: perfil.nombreUsuario, rolCodigo: perfil.rolCodigo, permisos: [] });
  const fixture = TestBed.createComponent(PerfilModalComponent);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne('/api/v1/auth/perfil').flush(perfil);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const texto = () => el.textContent ?? '';
  const botones = () => [...el.querySelectorAll('.pf-pie .pf-btn')].map(b => b.textContent!.trim());
  return { fixture, http, auth, el, c: fixture.componentInstance, texto, botones };
}

describe('PerfilModalComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('al abrir muestra primero los datos, sin permisos, y la opción Editar datos', () => {
    const { c, el, texto, botones } = abrir(PERFILES['comercial']);
    expect(c.modo()).toBe('ver');
    expect(texto()).toContain('Información personal');
    expect(texto()).toContain('MR');
    expect(texto()).toContain('45871236'); // el número se muestra completo
    // La etiqueta dice "DNI" y el valor es solo el número completo.
    const filaDni = [...el.querySelectorAll('.pf-fila')].find(f => f.querySelector('dt')?.textContent?.trim() === 'DNI');
    expect(filaDni?.querySelector('dd')?.textContent?.trim()).toBe('45871236');
    expect(texto()).not.toContain('••••');
    expect(texto()).toContain('Tienda Puruchuco');
    expect(texto()).not.toContain('permiso');
    expect(texto()).not.toContain('Apariencia');
    expect(texto()).not.toContain('Cuenta creada');
    expect(botones()).toEqual(['Cerrar', 'Editar datos']);
    expect(texto()).toContain('Seguridad'); // la contraseña y las sesiones están en la sección Seguridad
    expect(texto()).toContain('Cambiar contraseña');
  });

  it('los demás roles solo editan su teléfono; nombre y documento quedan bloqueados', () => {
    const { c, el, fixture, texto } = abrir(PERFILES['almacen']);
    expect(texto().match(/Almacén/g)?.length).toBe(2); // insignia del rol y fila Rol, sin repetir como área
    expect(texto()).not.toContain('Sin tienda asignada');
    c.editarDatos(); fixture.detectChanges();
    expect(el.querySelector('#pf-telefono')).not.toBeNull();
    expect(el.querySelector('#pf-nombre')).toBeNull();
    expect(el.querySelector('#pf-documento')).toBeNull();
    expect(el.querySelector('#pf-usuario')).toBeNull();
    expect(el.querySelectorAll('.pf-candado').length).toBe(3); // nombre, documento y correo
    expect(texto()).toContain('solo los modifica Administración');
  });

  it('valida el celular antes de enviarlo y lo guarda sin pedir la contraseña', () => {
    const { c, http, fixture, texto } = abrir(PERFILES['comercial']);
    c.editarDatos(); c.form.telefono = '98765';
    c.guardarDatos();
    http.expectNone('/api/v1/auth/perfil/telefono');
    expect(c.errores().telefono).toContain('9 dígitos');
    c.form.telefono = '+51 987 654 321';
    c.guardarDatos();
    const req = http.expectOne('/api/v1/auth/perfil/telefono');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ telefono: '987 654 321' });
    req.flush({ ...PERFILES['comercial'], telefono: '987 654 321' });
    fixture.detectChanges();
    expect(c.modo()).toBe('ver');
    expect(texto()).toContain('Teléfono actualizado');
    expect(texto()).toContain('+51 987 654 321');
  });

  it('el teléfono es obligatorio: no se puede quitar', () => {
    const { c, http } = abrir(PERFILES['almacen']);
    c.editarDatos(); c.form.telefono = '';
    c.guardarDatos();
    http.expectNone('/api/v1/auth/perfil/telefono');
    expect(c.errores().telefono).toBe('Escribe tu celular.');
  });

  it('sin cambios, guardar vuelve a los datos sin llamar a la API', () => {
    const { c } = abrir(PERFILES['almacen']);
    c.editarDatos();
    c.guardarDatos();
    expect(c.modo()).toBe('ver');
  });

  it('pregunta antes de cerrar con cambios sin guardar', () => {
    const { c, fixture, el } = abrir(PERFILES['comercial']);
    const cerrada = vi.fn(); c.cerrar.subscribe(cerrada);
    c.editarDatos(); c.form.telefono = '912';
    c.cerrarVentana(); fixture.detectChanges();
    expect(cerrada).not.toHaveBeenCalled();
    expect(el.querySelector('.pf-confirmar')).not.toBeNull();
    c.seguirEditando();
    expect(c.modo()).toBe('datos');
    c.cerrarVentana(); c.confirmarDescarte();
    expect(cerrada).toHaveBeenCalledTimes(1);
  });

  it('Cancelar sin cambios vuelve a la vista de datos sin preguntar', () => {
    const { c } = abrir(PERFILES['almacen']);
    c.editarDatos();
    c.cancelar();
    expect(c.modo()).toBe('ver');
    expect(c.descartarPara()).toBeNull();
  });

  it('avisa a Comercial cuando no tiene tienda asignada', () => {
    const { texto } = abrir({ ...PERFILES['comercial'], tiendaNombre: null });
    expect(texto()).toContain('Sin tienda asignada');
    expect(texto()).toContain('Solicita a Administración que te asigne una');
  });

  it('Administración edita todos sus datos en la misma ventana', () => {
    const { c, http, fixture, el, texto } = abrir(PERFILES['admin']);
    expect(texto()).toContain('Todas las sedes');
    c.editarDatos();
    http.expectOne('/api/v1/usuarios/1/datos').flush({ nombreCompleto: 'Administrador inicial', nombreUsuario: 'admin', tipoDocumento: null,
      documento: null, telefono: '987 654 321', correo: 'admin@indumotos.pe' });
    fixture.detectChanges();
    expect(c.form.correo).toBe('admin@indumotos.pe');
    for (const id of ['#pf-nombre', '#pf-documento', '#pf-telefono', '#pf-usuario']) expect(el.querySelector(id)).not.toBeNull();
    c.form.nombreCompleto = '  '; c.guardarDatos();
    expect(c.errores().nombreCompleto).toContain('nombre completo');
    c.form.nombreCompleto = 'Administrador  General'; c.form.documento = 'abc';
    c.guardarDatos();
    expect(c.errores().documento).toContain('DNI debe tener 8 dígitos');
    http.expectNone('/api/v1/usuarios/1/datos');
    c.form.documento = '41234567';
    c.guardarDatos();
    const req = http.expectOne('/api/v1/usuarios/1/datos');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ nombreCompleto: 'Administrador General', nombreUsuario: 'admin', tipoDocumento: 'DNI',
      documento: '41234567', telefono: '987 654 321', correo: 'admin@indumotos.pe' }); // conserva el correo
    req.flush({ nombreCompleto: 'Administrador General', nombreUsuario: 'admin', tipoDocumento: 'DNI', documento: '41234567', telefono: '987 654 321' });
    fixture.detectChanges();
    expect(c.modo()).toBe('ver');
    expect(texto()).toContain('Administrador General');
    expect(texto()).toContain('41234567');
    expect(texto()).toContain('Datos actualizados');
  });

  it('si Administración cambia su usuario, se cierra la sesión para ingresar con el nuevo', () => {
    const { c, http, auth } = abrir(PERFILES['admin']);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const salir = vi.spyOn(auth, 'logout');
    c.editarDatos();
    http.expectOne('/api/v1/usuarios/1/datos').flush({ nombreCompleto: 'Administrador inicial', nombreUsuario: 'admin', tipoDocumento: null,
      documento: null, telefono: '987 654 321', correo: 'admin@indumotos.pe' });
    c.form.nombreUsuario = 'Admin.Indumotos';
    c.guardarDatos();
    const req = http.expectOne('/api/v1/usuarios/1/datos');
    expect(req.request.body.nombreUsuario).toBe('admin.indumotos');
    req.flush({ nombreCompleto: 'Administrador inicial', nombreUsuario: 'admin.indumotos', documento: null, telefono: '987 654 321' });
    expect(salir).toHaveBeenCalled();
    expect(navegar).toHaveBeenCalledWith('/login');
  });

  it('Vitrina solo ve su cuenta, sin datos personales ni Editar datos', () => {
    const { c, texto, botones } = abrir(PERFILES['vitrina']);
    expect(texto()).not.toContain('Información personal');
    expect(texto()).not.toContain('Teléfono');
    expect(texto()).toContain('Cuenta compartida de la tienda');
    expect(botones()).toEqual(['Cerrar']); // la contraseña de la cuenta compartida la gestiona Administración
    expect(texto()).not.toContain('Cerrar otras sesiones');
    expect(texto()).toContain('la gestiona Administración desde Trabajadores');
    c.editarDatos();
    expect(c.modo()).toBe('ver');
  });

  it('cambia la contraseña solo con reglas válidas y luego pide ingresar de nuevo', () => {
    const { c, http, auth } = abrir(PERFILES['comercial']);
    const salir = vi.spyOn(auth, 'logout');
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    c.cambiarClave();
    c.claveActual = 'ClaveActual-123'; c.claveNueva = 'corta'; c.confirmarClave = 'corta'; c.tocarClave();
    c.guardarClave();
    http.expectNone('/api/v1/auth/perfil/clave');
    c.claveNueva = 'NuevaClave2026'; c.confirmarClave = 'NuevaClave2026'; c.tocarClave();
    c.guardarClave();
    expect(c.error()).toContain('símbolo'); // misma política que la API
    http.expectNone('/api/v1/auth/perfil/clave');
    c.claveNueva = 'NuevaClave-2026'; c.confirmarClave = 'NuevaClave-2025'; c.tocarClave();
    c.guardarClave();
    expect(c.error()).toContain('confirmación');
    http.expectNone('/api/v1/auth/perfil/clave');
    c.confirmarClave = 'NuevaClave-2026'; c.tocarClave();
    expect(c.reglasClave()).toEqual({ largo: true, distinta: true, coincide: true });
    c.guardarClave();
    const req = http.expectOne('/api/v1/auth/perfil/clave');
    expect(req.request.body).toEqual({ claveActual: 'ClaveActual-123', claveNueva: 'NuevaClave-2026' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(salir).toHaveBeenCalled();
  });

  it('con contraseña temporal abre en Crea tu contraseña y no se puede cerrar', () => {
    TestBed.configureTestingModule({ imports: [PerfilModalComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(PerfilModalComponent);
    fixture.componentRef.setInput('obligatorio', true);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/auth/perfil').flush(PERFILES['comercial']);
    fixture.detectChanges();
    const c = fixture.componentInstance, el = fixture.nativeElement as HTMLElement;
    const cerrada = vi.fn(); c.cerrar.subscribe(cerrada);
    expect(c.modo()).toBe('clave');
    expect(el.textContent).toContain('Crea tu contraseña');
    expect(el.textContent).toContain('Contraseña temporal');
    expect(el.querySelector('.pf-cerrar')).toBeNull();
    c.cerrarVentana(); c.cancelar(); c.alPulsarEscape();
    expect(cerrada).not.toHaveBeenCalled();
    expect(c.modo()).toBe('clave');
    expect(el.textContent).toContain('Cambio de contraseña obligatorio');
    const guardar = () => el.querySelector<HTMLButtonElement>('.pf-pie button[type=submit]')!;
    expect(guardar().textContent).toContain('Guardar y continuar');
    expect(guardar().disabled).toBe(true);
    c.claveActual = 'Temporal-2026!'; c.claveNueva = 'solominusculas'; c.tocarClave();
    expect(c.fuerza().nivel).toBe('debil');
    c.claveNueva = 'MiClaveSegura-2026'; c.confirmarClave = 'MiClaveSegura-2026'; c.tocarClave(); fixture.detectChanges();
    expect(c.fuerza()).toEqual({ puntos: 4, nivel: 'fuerte', texto: 'Fuerte' });
    expect(c.listaParaGuardar()).toBe(true);
    expect(guardar().disabled).toBe(false);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    c.salir();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    expect(navegar).toHaveBeenCalledWith('/login');
  });

  it('cierra la sesión en los demás dispositivos tras confirmar', () => {
    const { c, http, fixture, texto } = abrir(PERFILES['almacen']);
    expect(texto()).toContain('Cerrar otras sesiones');
    c.confirmandoSesiones.set(true); fixture.detectChanges();
    expect(texto()).toContain('Sí, cerrarlas');
    c.cerrarOtrasSesiones();
    const req = http.expectOne('/api/v1/auth/perfil/cerrar-otras-sesiones');
    expect(req.request.method).toBe('POST');
    req.flush({ cerradas: 2 });
    expect(c.aviso()).toBe('Se cerraron 2 sesiones en otros dispositivos');
    expect(c.confirmandoSesiones()).toBe(false);
  });

  it('muestra la última actualización de la contraseña y no acepta el nombre ni el usuario', () => {
    const { c, http, texto } = abrir({ ...PERFILES['comercial'], claveActualizadaEn: '2026-11-28T15:00:00Z' } as PerfilPrueba);
    expect(texto()).toContain('Última actualización: 28/11/2026');
    c.cambiarClave();
    c.claveActual = 'Actual-Clave2026'; c.claveNueva = 'Ramos-Clave2026'; c.confirmarClave = 'Ramos-Clave2026'; c.tocarClave();
    expect(c.listaParaGuardar()).toBe(false);
    c.guardarClave();
    expect(c.error()).toContain('nombre ni tu usuario');
    http.expectNone('/api/v1/auth/perfil/clave');
  });

  it('en el cambio obligatorio muestra cuándo vence la contraseña temporal', () => {
    TestBed.configureTestingModule({ imports: [PerfilModalComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(PerfilModalComponent);
    fixture.componentRef.setInput('obligatorio', true);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/auth/perfil').flush({ ...PERFILES['almacen'], debeCambiarClave: true, claveTemporalVence: '2026-12-02T15:30:00' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('La contraseña temporal vence el 02/12/2026 a las 15:30');
  });

  it('muestra el error de carga y permite reintentar', () => {
    TestBed.configureTestingModule({ imports: [PerfilModalComponent], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(PerfilModalComponent);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/auth/perfil').flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance.errorCarga()).not.toBe('');
    fixture.componentInstance.cargar();
    http.expectOne('/api/v1/auth/perfil').flush(PERFILES['almacen']);
    expect(fixture.componentInstance.perfil()?.nombreUsuario).toBe('cmendoza');
  });
});

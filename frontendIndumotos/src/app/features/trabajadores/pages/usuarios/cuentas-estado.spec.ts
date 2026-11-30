import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth.service';
import { FichaDialogComponent } from '../../../inventario/components/ficha-dialog/ficha-dialog.component';
import { UsuariosPage } from './usuarios.page';
import { DetalleCuenta } from '../../models/usuarios.model';

const detalle = (estado: string): DetalleCuenta => ({
  id: 2, nombreCompleto: 'Miguel Rojas', nombreUsuario: 'miguel', rolCodigo: 'INVENTARIOS', rolNombre: 'Inventarios',
  estado, tiendaNombre: null, creadoEn: '2026-11-01T10:00:00Z', actualizadoEn: '2026-11-01T10:00:00Z',
  permisosEfectivos: ['FICHAS_REGISTRAR'], excepciones: [{ codigo: 'FICHAS_EDITAR', porRol: true, excepcion: 'DENEGAR', permitido: false }],
  ultimoCambioEstado: null
});
const datos = { nombreCompleto: 'Miguel Rojas', nombreUsuario: 'miguel', tipoDocumento: 'DNI', documento: '75711318',
  telefono: '987654321', correo: 'miguel@indumotos.pe', creadoPor: 'admin', debeCambiarClave: false };

describe('HU-16 y HU-17: cuentas', () => {
  function crear(permisos: string[]) {
    TestBed.configureTestingModule({ imports: [UsuariosPage], providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { can: (p: string) => permisos.includes(p) } }] });
    const fixture = TestBed.createComponent(UsuariosPage);
    return { fixture, page: fixture.componentInstance, http: TestBed.inject(HttpTestingController) };
  }

  it('abre Ver detalle en una ventana visible y permite cerrarla con Escape', async () => {
    const { fixture, http } = crear(['USUARIOS_CONSULTAR']);
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve, 300));
    http.expectOne(req => req.url === '/api/v1/usuarios').flush({ items: [
      { id: 2, nombreCompleto: 'Miguel Rojas', nombreUsuario: 'miguel', rolCodigo: 'INVENTARIOS', estado: 'ACTIVO' }
    ], pagina: 0, tamano: 10, totalElementos: 1 });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.link-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(dialog.textContent).toContain('Cargando detalle');
    http.expectOne('/api/v1/usuarios/2').flush(detalle('ACTIVO'));
    http.expectOne('/api/v1/usuarios/2/estado/historial').flush([]);
    http.expectOne('/api/v1/usuarios/2/datos').flush(datos);
    http.expectOne('/api/v1/usuarios/2/sedes').flush([{ id: 1, codigo: 'ALM', nombre: 'Almacén Puruchuco', tipo: 'ALMACEN', principal: true }, { id: 2, codigo: 'TDA', nombre: 'Tienda Puruchuco', tipo: 'TIENDA', principal: false }]);
    http.expectOne('/api/v1/usuarios/2/clave/historial').flush([]);
    fixture.detectChanges();
    expect(dialog.textContent).toContain('Miguel Rojas');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    http.verify();
  });

  it('consulta la cuenta y la desactiva solo después de confirmar con motivo', () => {
    const { fixture, page, http } = crear(['USUARIOS_CONSULTAR', 'USUARIOS_DESACTIVAR']);
    page.verDetalle(2);
    http.expectOne('/api/v1/usuarios/2').flush(detalle('ACTIVO'));
    http.expectOne('/api/v1/usuarios/2/estado/historial').flush([]);
    http.expectOne('/api/v1/usuarios/2/datos').flush(datos);
    http.expectOne('/api/v1/usuarios/2/sedes').flush([{ id: 1, codigo: 'ALM', nombre: 'Almacén Puruchuco', tipo: 'ALMACEN', principal: true }, { id: 2, codigo: 'TDA', nombre: 'Tienda Puruchuco', tipo: 'TIENDA', principal: false }]);
    http.expectOne('/api/v1/usuarios/2/clave/historial').flush([]);
    fixture.detectChanges();
    const ficha = fixture.nativeElement.textContent as string;
    expect(ficha).toContain('75711318');
    expect(ficha).toContain('miguel@indumotos.pe');
    expect(ficha).toContain('por @admin');
    expect(ficha).toContain('Almacén Puruchuco');
    expect(ficha).toContain('Tienda Puruchuco');
    expect(ficha).not.toContain('Datos del trabajador');
    expect(ficha).not.toContain('Editar datos');

    page.pestana.set('accesos');
    fixture.detectChanges();
    const accesos = fixture.nativeElement.textContent as string;
    expect(accesos).toContain('Registrar fichas');
    expect(accesos).toContain('FICHAS_REGISTRAR');
    expect(accesos).toContain('Denegado: FICHAS_EDITAR');

    page.pedirConfirmacion();
    expect(page.errorEstado()).toBe('Escribe el motivo del cambio.');
    expect(page.confirmando()).toBe(false);

    page.motivo = 'Dejó la empresa';
    page.pedirConfirmacion();
    expect(page.confirmando()).toBe(true);
    http.expectNone('/api/v1/usuarios/2/estado');

    page.cambiarEstado();
    const put = http.expectOne('/api/v1/usuarios/2/estado');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ estado: 'INACTIVO', motivo: 'Dejó la empresa' });
    put.flush({ ...detalle('INACTIVO'), ultimoCambioEstado: { estadoAnterior: 'ACTIVO', estadoNuevo: 'INACTIVO', motivo: 'Dejó la empresa', actor: 'admin', fecha: '2026-11-23T10:00:00Z' } });
    http.expectOne('/api/v1/usuarios/2/estado/historial').flush([{ estadoAnterior: 'ACTIVO', estadoNuevo: 'INACTIVO', motivo: 'Dejó la empresa', actor: 'admin', fecha: '2026-11-23T10:00:00Z' }]);
    expect(page.detalle()?.estado).toBe('INACTIVO');
    expect(page.mensajeEstado()).toBe('Cuenta miguel desactivada.');
    expect(page.historial().length).toBe(1);
  });

  it('muestra el motivo del servidor cuando el cambio no se permite', () => {
    const { page, http } = crear(['USUARIOS_CONSULTAR', 'USUARIOS_DESACTIVAR']);
    page.verDetalle(1);
    http.expectOne('/api/v1/usuarios/1').flush({ ...detalle('ACTIVO'), id: 1, rolCodigo: 'ADMIN' });
    http.expectOne('/api/v1/usuarios/1/estado/historial').flush([]);
    page.motivo = 'Prueba'; page.cambiarEstado();
    http.expectOne('/api/v1/usuarios/1/estado').flush({ error: 'Debe quedar al menos un administrador activo' }, { status: 409, statusText: 'Conflict' });
    expect(page.errorEstado()).toBe('Debe quedar al menos un administrador activo');
    expect(page.detalle()?.estado).toBe('ACTIVO');
  });
});

describe('HU-22: disponibilidad confiable', () => {
  it('muestra motivo, responsable y si la moto se puede ofrecer en la ficha', () => {
    TestBed.configureTestingModule({ imports: [FichaDialogComponent], providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { can: (p: string) => p === 'DISPONIBILIDAD_CONSULTAR' } }] });
    const fixture = TestBed.createComponent(FichaDialogComponent);
    fixture.componentRef.setInput('id', 8);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/motocicletas/8/disponibilidad').flush({ id: 8, chasis: 'IND-0008', marca: 'Ronco', modelo: 'RZ',
      color: 'Negro', ubicacion: 'Tienda', estado: 'EN_REVISION', motivo: 'Diferencia de datos en revisión: color',
      actualizadoEn: '2026-11-22T10:00:00Z', registradoPor: 'inventarios', puedeOfrecerse: false });
    http.expectOne('/api/v1/motocicletas/8/disponibilidad/historial').flush([]);
    http.expectNone('/api/v1/motocicletas/8');
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('inventarios');
    expect(texto).toContain('Diferencia de datos en revisión: color');
    expect(texto).toContain('No ofrecer por ahora');
    expect(texto).toContain('En revisión');
    expect(texto).toContain('Tienda');
    http.verify();
  });
});

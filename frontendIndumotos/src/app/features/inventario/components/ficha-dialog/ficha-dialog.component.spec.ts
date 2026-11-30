import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { FichaDialogComponent } from './ficha-dialog.component';

const FICHA = { id: 7, llegadaId: 3, marca: 'Honda', modelo: 'CB 190R', color: 'Rojo', chasisCompleto: 'LXDM26R0000000007',
  numeroMotor: 'MOT-7', dua: '118-2026', itemDua: '4', creadorUsuario: 'rhuaman', creadoEn: '2026-11-20T10:00:00Z' };
const VACIA = { datos: { anio: null, cilindrada: null, transmision: null, combustible: null, descripcion: null, version: 0 },
  actualizadoPor: null, actualizadoEn: null };

describe('Ficha de motocicleta: características (ficha ampliada)', () => {
  const crear = (permisos: string[]) => {
    TestBed.configureTestingModule({ imports: [FichaDialogComponent], providers: [provideHttpClient(), provideHttpClientTesting(),
      provideRouter([]), { provide: AuthService, useValue: { can: (p: string) => permisos.includes(p) } }] });
    const fixture = TestBed.createComponent(FichaDialogComponent);
    fixture.componentRef.setInput('id', 7);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/motocicletas/7').flush(FICHA);
    http.expectOne('/api/v1/llegadas/3').flush({ id: 3, numeroGuia: 'GR-2026-0118' });
    return { fixture, http, ficha: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  };

  it('muestra las características y quién las actualizó', () => {
    const { fixture, http, el } = crear(['INVENTARIO_CONSULTAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ datos: { anio: 2026, cilindrada: 150,
      transmision: 'Manual', combustible: 'Gasolina', descripcion: null, version: 2 },
      actualizadoPor: 'Rosa Huamán Torres', actualizadoEn: '2026-11-30T15:00:00Z' });
    fixture.detectChanges();
    const texto = el.textContent ?? '';
    expect(texto).toContain('Características');
    expect(texto).toContain('150 cc');
    expect(texto).toContain('Rosa Huamán Torres');
    expect(texto).toContain('Sin registrar'); // la descripción vacía
    // Sin FICHAS_EDITAR no aparece el botón para editarlas.
    expect([...el.querySelectorAll('button')].some(b => b.textContent?.includes('Características'))).toBe(false);
    http.verify();
  });

  it('guarda con la versión vigente y deja los vacíos como null', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    expect(ficha.puedeEditarCaracteristicas()).toBe(true);
    ficha.abrirAccion('caracteristicas');
    ficha.carac = { anio: '2026', cilindrada: '150', transmision: 'Automática', combustible: '', descripcion: '  ' };
    ficha.guardarCaracteristicas();
    const req = http.expectOne(r => r.method === 'PUT' && r.url === '/api/v1/motocicletas/7/ficha-ampliada');
    expect(req.request.body).toEqual({ anio: 2026, cilindrada: 150, transmision: 'Automática', combustible: null,
      descripcion: null, version: 0 });
    req.flush({ ...VACIA, datos: { ...req.request.body, version: 1 }, actualizadoPor: 'Rosa Huamán Torres' });
    expect(ficha.caracteristicas()?.datos.version).toBe(1);
    expect(ficha.accion()).toBeNull();
    expect(ficha.exito()).toBe('Características guardadas.');
    http.verify();
  });

  it('valida año y cilindrada antes de enviar', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    ficha.abrirAccion('caracteristicas');
    ficha.carac.anio = '1800';
    ficha.guardarCaracteristicas();
    expect(ficha.errorCarac).toContain('1900 y 2100');
    ficha.carac = { ...ficha.carac, anio: '', cilindrada: '6000' };
    ficha.guardarCaracteristicas();
    expect(ficha.errorCarac).toContain('1 y 5000');
    http.expectNone(r => r.method === 'PUT');
    http.verify();
  });

  it('si otra persona guardó antes, avisa y vuelve a cargar sus datos', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    ficha.abrirAccion('caracteristicas');
    ficha.carac.anio = '2025';
    ficha.guardarCaracteristicas();
    http.expectOne(r => r.method === 'PUT').flush({ error: 'Otra persona cambió esta ficha.' }, { status: 409, statusText: 'Conflict' });
    expect(ficha.error()).toContain('Otra persona cambió esta ficha.');
    expect(ficha.accion()).toBeNull();
    http.expectOne(r => r.method === 'GET' && r.url === '/api/v1/motocicletas/7/ficha-ampliada')
      .flush({ ...VACIA, datos: { ...VACIA.datos, anio: 2024, version: 1 } });
    expect(ficha.caracteristicas()?.datos.anio).toBe(2024);
    http.verify();
  });

  it('si la ficha ampliada falla, el resto de la ficha se sigue mostrando', () => {
    const { fixture, http, el } = crear(['INVENTARIO_CONSULTAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ error: 'x' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(el.textContent).toContain('LXDM26R0000000007');
    expect(el.textContent).not.toContain('Características');
    http.verify();
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { FichaDialogComponent } from './ficha-dialog.component';

const FICHA = { id: 7, llegadaId: 3, marca: 'Honda', modelo: 'CB 190R', color: 'Rojo', chasisCompleto: 'LXDM26R0000000007',
  numeroMotor: 'MOT-7', dua: '118-2026', itemDua: '4', creadorUsuario: 'rhuaman', creadoEn: '2026-11-20T10:00:00Z' };
const SIN_CATALOGO = { motorizacion: null, cilindrada: null, transmision: null, transmisionTipo: null };
const CB190 = { motorizacion: 'COMBUSTION', cilindrada: 184, transmision: 'Mecánica de 5 velocidades', transmisionTipo: 'Manual' };
const E_URBAN = { motorizacion: 'ELECTRICA', cilindrada: null, transmision: 'Automática', transmisionTipo: 'Automática' };
const VACIA = { datos: { anio: null, cilindrada: null, transmision: null, combustible: null, descripcion: null, version: 0 },
  catalogo: SIN_CATALOGO, fotos: [] as { id: number; mime: string; tamano: number; fecha: string; autor: string }[],
  actualizadoPor: null, actualizadoEn: null, aviso: null };
const FOTO = (id: number) => ({ id, mime: 'image/png', tamano: 10, fecha: '2026-11-30T15:00:00Z', autor: 'Rosa Huamán Torres' });
const archivo = (tipo: string, bytes = 10) => new File([new Uint8Array(bytes)], 'moto', { type: tipo });
const entrada = (f: File) => ({ files: [f], value: 'x' }) as unknown as HTMLInputElement;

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
      transmision: 'Manual', combustible: 'Gasolina', descripcion: null, version: 2 }, catalogo: SIN_CATALOGO,
      actualizadoPor: 'Rosa Huamán Torres', actualizadoEn: '2026-11-30T15:00:00Z', aviso: null });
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
    expect(ficha.errorCarac).toContain(`1900 y ${ficha.anioMaximo}`);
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

  it('toma del catálogo lo que define el modelo y no deja contradecirlo', () => {
    const { fixture, http, ficha, el } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ ...VACIA, catalogo: CB190 });
    fixture.detectChanges();
    expect(el.textContent).toContain('Combustión · 184 cc · Mecánica de 5 velocidades');
    expect(el.textContent).toContain('184 cc');
    expect(ficha.combustibles()).toEqual(['Gasolina', 'Híbrida']);
    ficha.abrirAccion('caracteristicas');
    expect(ficha.carac.cilindrada).toBe('184');
    expect(ficha.carac.transmision).toBe('Manual');
    ficha.carac = { ...ficha.carac, cilindrada: '150', transmision: 'Automática', combustible: 'Gasolina' };
    ficha.guardarCaracteristicas();
    const req = http.expectOne(r => r.method === 'PUT');
    expect(req.request.body).toMatchObject({ cilindrada: 184, transmision: 'Manual', combustible: 'Gasolina' });
    req.flush(VACIA);
    http.verify();
  });

  it('un modelo eléctrico va sin cilindrada y con combustible Eléctrica', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ ...VACIA, catalogo: E_URBAN });
    fixture.detectChanges();
    ficha.abrirAccion('caracteristicas');
    expect(ficha.carac.combustible).toBe('Eléctrica');
    expect(ficha.tieneCilindrada()).toBe(false);
    ficha.carac.cilindrada = '120';
    ficha.guardarCaracteristicas();
    const req = http.expectOne(r => r.method === 'PUT');
    expect(req.request.body).toMatchObject({ cilindrada: null, combustible: 'Eléctrica', transmision: 'Automática' });
    req.flush(VACIA);
    http.verify();
  });

  it('el año llega hasta el siguiente al actual', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    ficha.abrirAccion('caracteristicas');
    ficha.carac.anio = String(ficha.anioMaximo + 1);
    ficha.guardarCaracteristicas();
    expect(ficha.errorCarac).toContain(String(ficha.anioMaximo));
    http.expectNone(r => r.method === 'PUT');
    http.verify();
  });

  it('muestra el aviso de la API y el historial al pedirlo', () => {
    const { fixture, http, ficha, el } = crear(['INVENTARIO_CONSULTAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ ...VACIA, catalogo: CB190,
      datos: { ...VACIA.datos, cilindrada: 150, version: 1 }, actualizadoPor: 'Rosa Huamán Torres',
      actualizadoEn: '2026-11-30T15:00:00Z', aviso: 'Según el catálogo la cilindrada del modelo es 184 cc.' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Según el catálogo la cilindrada del modelo es 184 cc.');
    ficha.alternarHistorialCarac();
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada/historial').flush([
      { datos: { ...VACIA.datos, anio: 2026, cilindrada: 150, version: 1 }, actor: 'Rosa Huamán Torres', fecha: '2026-11-30T15:00:00Z' }]);
    fixture.detectChanges();
    expect(el.textContent).toContain('Año 2026 · 150 cc');
    ficha.alternarHistorialCarac(); ficha.alternarHistorialCarac(); // al volver a abrirlo no consulta de nuevo
    http.verify();
  });

  it('muestra las fotos con su autor y solo deja adjuntar o quitar con FICHAS_EDITAR', () => {
    globalThis.URL.createObjectURL ??= () => 'blob:prueba';
    globalThis.URL.revokeObjectURL ??= () => {};
    const { fixture, http, ficha, el } = crear(['INVENTARIO_CONSULTAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush({ ...VACIA, fotos: [FOTO(1)] });
    http.expectOne('/api/v1/motocicletas/7/fotos/1').flush(new Blob([new Uint8Array([1])], { type: 'image/png' }));
    fixture.detectChanges();
    expect(el.textContent).toContain('Fotografías');
    expect(el.textContent).toContain('1 de 3');
    expect(el.querySelector('.fotos-moto img')).not.toBeNull();
    expect(ficha.puedeEditarFotos()).toBe(false);
    expect(el.textContent).not.toContain('Adjuntar foto');
    http.verify();
  });

  it('valida la foto antes de enviarla y no pasa de tres', () => {
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    ficha.adjuntarFoto(entrada(archivo('image/gif')));
    expect(ficha.errorFoto()).toBe('Usa una foto JPG o PNG.');
    ficha.adjuntarFoto(entrada(archivo('image/png', 5 * 1024 * 1024 + 1)));
    expect(ficha.errorFoto()).toContain('5 MB');
    ficha.caracteristicas.set({ ...VACIA, fotos: [FOTO(1), FOTO(2), FOTO(3)] } as never);
    ficha.adjuntarFoto(entrada(archivo('image/png')));
    expect(ficha.errorFoto()).toContain('3 fotos');
    http.expectNone(r => r.method === 'POST');
    http.verify();
  });

  it('adjunta y quita una foto con la respuesta de la API', () => {
    globalThis.URL.createObjectURL ??= () => 'blob:prueba';
    globalThis.URL.revokeObjectURL ??= () => {};
    const { fixture, http, ficha } = crear(['INVENTARIO_CONSULTAR', 'FICHAS_EDITAR']);
    http.expectOne('/api/v1/motocicletas/7/ficha-ampliada').flush(VACIA);
    fixture.detectChanges();
    ficha.adjuntarFoto(entrada(archivo('image/jpeg')));
    const subida = http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/motocicletas/7/fotos');
    expect((subida.request.body as FormData).get('imagen')).toBeTruthy();
    subida.flush({ ...VACIA, fotos: [FOTO(5)] });
    http.expectOne('/api/v1/motocicletas/7/fotos/5').flush(new Blob([new Uint8Array([1])]));
    expect(ficha.exito()).toBe('Foto adjunta.');
    expect(ficha.fotos().length).toBe(1);
    ficha.quitandoFoto.set(FOTO(5));
    ficha.quitarFoto();
    http.expectOne(r => r.method === 'DELETE' && r.url === '/api/v1/motocicletas/7/fotos/5').flush(VACIA);
    expect(ficha.fotos().length).toBe(0);
    expect(ficha.fotoUrls()[5]).toBeUndefined();
    expect(ficha.exito()).toBe('Foto quitada.');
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

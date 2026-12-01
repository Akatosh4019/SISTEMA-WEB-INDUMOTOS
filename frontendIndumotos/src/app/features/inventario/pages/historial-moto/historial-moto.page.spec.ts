import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { HistorialMotoPage } from './historial-moto.page';
const respuesta = {
  motocicleta: {
    id: 7,
    chasisCompleto: 'DEMO0042',
    marca: 'DEMO',
    modelo: 'Modelo de prueba',
    color: 'Azul',
  },
  items: [
    {
      clave: 'ficha:7',
      fecha: '2026-11-23T15:00:00Z',
      tipo: 'FICHA_REGISTRADA',
      descripcion: 'Ficha de motocicleta registrada',
      registradoPor: 'miguel',
      origen: null,
      destino: null,
      solicitudId: null,
    },
  ],
  pagina: 0,
  tamano: 20,
  totalElementos: 1,
  totalPaginas: 1,
  fuentesDisponibles: ['fichas'],
};
describe('Historial de una moto', () => {
  function preparar() {
    const parametros = new BehaviorSubject(convertToParamMap({ id: '7' }));
    TestBed.configureTestingModule({
      imports: [HistorialMotoPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: parametros } },
      ],
    });
    const fixture = TestBed.createComponent(HistorialMotoPage),
      http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne(
        (r) =>
          r.url === '/api/v1/motocicletas/7/historial-integral' && r.params.get('pagina') === '0',
      )
      .flush(respuesta);
    return { fixture, page: fixture.componentInstance, http, parametros };
  }
  it('muestra unidad, responsable y fecha de Perú', () => {
    const { fixture, http } = preparar();
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('DEMO0042');
    expect(texto).toContain('miguel');
    expect(texto).toContain('23/11/2026, 10:00');
    expect(texto).toContain('Ficha registrada');
    http.verify();
  });
  it('filtra por fechas y vuelve a todos los eventos', () => {
    const { page, http } = preparar();
    page.desde = '2026-11-20';
    page.hasta = '2026-11-24';
    page.buscar();
    http
      .expectOne(
        (r) => r.params.get('desde') === '2026-11-20' && r.params.get('hasta') === '2026-11-24',
      )
      .flush(respuesta);
    page.limpiar();
    http.expectOne((r) => !r.params.has('desde') && !r.params.has('hasta')).flush(respuesta);
    expect(page.desde).toBe('');
    http.verify();
  });
  it('no consulta si el intervalo está invertido', () => {
    const { page, http } = preparar();
    page.desde = '2026-11-25';
    page.hasta = '2026-11-20';
    page.buscar();
    expect(page.errorFechas()).toContain('posterior');
    http.expectNone((r) => r.url.includes('historial-integral'));
    http.verify();
  });
  it('conserva filtros al cambiar de página', () => {
    const { page, http } = preparar();
    page.desde = '2026-11-20';
    page.buscar();
    http
      .expectOne((r) => r.params.get('pagina') === '0')
      .flush({ ...respuesta, totalElementos: 21, totalPaginas: 2 });
    page.irPagina(1);
    http
      .expectOne((r) => r.params.get('pagina') === '1' && r.params.get('desde') === '2026-11-20')
      .flush({ ...respuesta, pagina: 1, totalElementos: 21, totalPaginas: 2 });
    expect(page.resultado()?.pagina).toBe(1);
    http.verify();
  });
  it('no confunde un error de permisos con un historial vacío', () => {
    const { page, http } = preparar();
    page.buscar();
    http
      .expectOne((r) => r.url.includes('historial-integral'))
      .flush({}, { status: 403, statusText: 'Forbidden' });
    expect(page.error()).toContain('permiso');
    expect(page.resultado()).toBeNull();
    http.verify();
  });
  it('descarta respuestas antiguas al elegir otra moto', () => {
    const { page, http, parametros } = preparar();
    page.buscar();
    const anterior = http.expectOne((r) => r.url.includes('/7/'));
    parametros.next(convertToParamMap({ id: '8' }));
    http
      .expectOne((r) => r.url.includes('/8/'))
      .flush({
        ...respuesta,
        motocicleta: { ...respuesta.motocicleta, id: 8, chasisCompleto: 'OTRA0042' },
      });
    anterior.flush(respuesta);
    expect(page.resultado()?.motocicleta.id).toBe(8);
    http.verify();
  });
});

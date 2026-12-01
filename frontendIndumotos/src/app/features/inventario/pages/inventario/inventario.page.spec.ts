import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { InventarioPage } from './inventario.page';
import { AuthService } from '../../../../core/auth/auth.service';

describe('InventarioPage', () => {
  let http: HttpTestingController;
  let page: InventarioPage;
  let fixture: ComponentFixture<InventarioPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InventarioPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    fixture = TestBed.createComponent(InventarioPage);
    TestBed.inject(AuthService).access.set({
      usuarioId: 1,
      nombreUsuario: 'inventarios',
      rolCodigo: 'INVENTARIOS',
      permisos: [{ codigo: 'INVENTARIO_CONSULTAR', permitido: true }],
    });
    http = TestBed.inject(HttpTestingController);
    page = fixture.componentInstance;
    fixture.detectChanges();
    http
      .expectOne('/api/v1/comercial/opciones')
      .flush([{ marca: 'RONCO', modelo: 'RZ 250', color: 'ROJO' }]);
    http.expectOne('/api/v1/motocicletas?pagina=0&tamano=10').flush({
      items: [],
      pagina: 0,
      tamano: 10,
      totalElementos: 0,
      totalPaginas: 0,
    });
  });

  afterEach(() => http.verify());

  it('combina el sufijo y los filtros y conserva la consulta al paginar', () => {
    page.filtros = { chasis: ' 0042 ', marca: ' RONCO ', modelo: '', color: ' ROJO ' };
    page.buscar();
    const first = http.expectOne(
      (req) =>
        req.url === '/api/v1/motocicletas' &&
        req.params.get('chasis') === '0042' &&
        req.params.get('marca') === 'RONCO' &&
        req.params.get('color') === 'ROJO' &&
        req.params.get('pagina') === '0',
    );
    first.flush({
      items: [{ id: 8, marca: 'RONCO', modelo: 'RZ', color: 'ROJO', chasisVista: '**** 0042' }],
      pagina: 0,
      tamano: 10,
      totalElementos: 11,
      totalPaginas: 2,
    });
    expect(page.page()?.totalElementos).toBe(11);
    page.irPagina(1);
    const next = http.expectOne(
      (req) =>
        req.params.get('pagina') === '1' &&
        req.params.get('chasis') === '0042' &&
        req.params.get('marca') === 'RONCO',
    );
    next.flush({ items: [], pagina: 1, tamano: 10, totalElementos: 11, totalPaginas: 2 });
    expect(page.page()?.pagina).toBe(1);
  });

  it('rechaza un sufijo incompleto sin llamar a la API', () => {
    page.filtros.chasis = '042';
    page.buscar();
    expect(page.error()).toContain('cuatro dígitos');
    http.expectNone('/api/v1/motocicletas?pagina=0&tamano=10&chasis=042');
  });

  it('muestra ausencia de resultados al buscar el chasis completo', () => {
    page.filtros.chasis = 'DEMO-A-0042';
    page.buscar();
    http
      .expectOne((req) => req.params.get('chasis') === 'DEMO-A-0042')
      .flush({
        items: [],
        pagina: 0,
        tamano: 10,
        totalElementos: 0,
        totalPaginas: 0,
      });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay coincidencias');
  });

  it('abre la ficha sobre el inventario y la cierra sin perder la lista', () => {
    page.fichaAbierta.set(8);
    fixture.detectChanges();
    http
      .expectOne('/api/v1/motocicletas/8')
      .flush({
        id: 8,
        llegadaId: 2,
        marca: 'RONCO',
        modelo: 'RZ 250',
        color: 'Rojo',
        chasisCompleto: 'DEMO-A-0042',
        numeroMotor: 'MOTOR-1',
        dua: 'DUA-1',
        itemDua: '1',
        creadorUsuario: 'inventarios',
        creadoEn: '2026-11-19T09:00:00Z',
      });
    http.expectOne('/api/v1/llegadas/2').flush({ id: 2, numeroGuia: 'TG01-38337' });
    http.expectOne('/api/v1/motocicletas/8/ficha-ampliada').flush({datos:{anio:null,cilindrada:null,transmision:null,
      combustible:null,descripcion:null,version:0},catalogo:{motorizacion:null,cilindrada:null,transmision:null,transmisionTipo:null},fotos:[],
      actualizadoPor:null,actualizadoEn:null,aviso:null});
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain(
      'DEMO-A-0042',
    );
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain(
      'TG01-38337',
    );
    page.cerrarFicha();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(page.page()).not.toBeNull();
  });

  it('muestra estado, ubicación y guía en la tabla y separa Diferencias en su pestaña', () => {
    page.buscar();
    http
      .expectOne((req) => req.url === '/api/v1/motocicletas')
      .flush({
        items: [
          {
            id: 8,
            marca: 'RONCO',
            modelo: 'RZ 250',
            color: 'ROJO',
            chasisVista: '**** 0042',
            llegadaId: 2,
            numeroGuia: 'TG01-38337',
            ubicacion: 'Almacén central',
            estado: 'BLOQUEADA',
            puedeOfrecerse: false,
          },
        ],
        pagina: 0,
        tamano: 10,
        totalElementos: 1,
        totalPaginas: 1,
      });
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('TG01-38337');
    expect(texto).toContain('Almacén central');
    expect(texto).toContain('Bloqueada');
    expect(texto).not.toContain('BLOQUEADA');

    TestBed.inject(AuthService).access.set({
      usuarioId: 1,
      nombreUsuario: 'admin',
      rolCodigo: 'ADMIN',
      permisos: [
        { codigo: 'INVENTARIO_CONSULTAR', permitido: true },
        { codigo: 'DIFERENCIAS_CONSULTAR', permitido: true },
      ],
    });
    page.vista.set('diferencias');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-diferencias-panel')).not.toBeNull();
    http
      .expectOne((req) => req.url === '/api/v1/diferencias')
      .flush({ items: [], pagina: 0, totalElementos: 0 });
  });

  describe('consultas pendientes', () => {
    const vacia = { items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 };
    afterEach(() => vi.useRealTimers());

    it('el envío manual reemplaza la búsqueda automática sin duplicarla', () => {
      vi.useFakeTimers();
      page.buscarChasis('0042');
      vi.advanceTimersByTime(299);
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
      page.filtros.chasis = '0001';
      page.buscar();
      http.expectOne((req) => req.params.get('chasis') === '0001').flush(vacia);
      vi.advanceTimersByTime(500);
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
    });

    it('un chasis incompleto cancela la consulta anterior y no deja la carga activa', () => {
      vi.useFakeTimers();
      page.filtros.chasis = '0042';
      page.buscar();
      const anterior = http.expectOne((req) => req.params.get('chasis') === '0042');
      page.buscarChasis('004');
      vi.advanceTimersByTime(300);
      expect(anterior.cancelled).toBe(true);
      expect(page.page()).toBeNull();
      expect(page.loading()).toBe(false);
      expect(page.aviso()).toContain('cuatro dígitos');
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
    });

    it('limpiar cancela la búsqueda pendiente y la consulta en curso y consulta una sola vez', () => {
      vi.useFakeTimers();
      page.filtros.chasis = '0042';
      page.buscar();
      const anterior = http.expectOne((req) => req.params.get('chasis') === '0042');
      page.filtros.marca = 'RONCO';
      page.alCambiarFiltro();
      page.limpiar();
      expect(anterior.cancelled).toBe(true);
      http
        .expectOne('/api/v1/motocicletas?pagina=0&tamano=10')
        .flush({ ...vacia, totalElementos: 22, totalPaginas: 3 });
      vi.advanceTimersByTime(500);
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
      expect(page.filtros).toEqual({ chasis: '', marca: '', modelo: '', color: '' });
      expect(page.page()?.totalElementos).toBe(22);
    });

    it('cambiar de página descarta la búsqueda automática pendiente', () => {
      page.buscar();
      http
        .expectOne((req) => req.url === '/api/v1/motocicletas')
        .flush({ ...vacia, totalElementos: 15, totalPaginas: 2 });
      vi.useFakeTimers();
      page.buscarChasis('0042');
      page.irPagina(1);
      http
        .expectOne((req) => req.params.get('pagina') === '1')
        .flush({ ...vacia, pagina: 1, totalElementos: 15, totalPaginas: 2 });
      vi.advanceTimersByTime(500);
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
      expect(page.page()?.pagina).toBe(1);
    });

    it('cancela la consulta y el temporizador al salir del componente', () => {
      vi.useFakeTimers();
      page.filtros.chasis = '0042';
      page.buscar();
      const enCurso = http.expectOne((req) => req.params.get('chasis') === '0042');
      page.buscarChasis('0043');
      fixture.destroy();
      expect(enCurso.cancelled).toBe(true);
      vi.advanceTimersByTime(500);
      http.expectNone((req) => req.url === '/api/v1/motocicletas');
    });
  });
});

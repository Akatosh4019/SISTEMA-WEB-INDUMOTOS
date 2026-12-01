import { vi } from 'vitest';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { LlegadasPage } from './llegadas.page';

describe('LlegadasPage', () => {
  it('permite quitar una foto y cancelar descarta todo el formulario', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { can: (permiso: string) => permiso === 'LLEGADAS_REGISTRAR' },
        },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.abrirNueva();
    page.form.numeroGuia = 'GUIA-EQUIVOCADA';
    page.form.observacion = 'Borrador';
    const primera = new File(['uno'], 'primera.jpg', { type: 'image/jpeg' });
    const segunda = new File(['dos'], 'segunda.jpg', { type: 'image/jpeg' });
    const input = { files: [primera, segunda], value: 'seleccionadas' };
    page.seleccionarImagenes({ target: input } as unknown as Event);
    expect(input.value).toBe('');
    expect(page.imagenes.length).toBe(2);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.new-arrival-dialog .selected-guides .chosen-file'),
    ).not.toBeNull();
    page.vistasPrevias[0] = 'blob:primera';
    page.abrirVistaPrevia(0);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#vista-guia-titulo')?.textContent).toContain(
      'Página 1 de 2',
    );
    page.cerrarVistaPrevia();
    expect(page.imagenes).toHaveLength(2);
    (fixture.nativeElement.querySelector('.remove-file') as HTMLButtonElement).click();
    expect(page.imagenes.map((foto) => foto.name)).toEqual(['segunda.jpg']);
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector('.dialog-actions .secondary-button') as HTMLButtonElement
    ).click();
    expect(page.nuevaAbierta()).toBe(false);
    expect(page.imagenes).toEqual([]);
    expect(page.form.numeroGuia).toBe('');
    expect(page.form.observacion).toBe('');
    page.abrirNueva();
    expect(page.imagenes).toEqual([]);
    expect(page.form.numeroGuia).toBe('');
    http.expectNone('/api/v1/llegadas/con-guia');
    http.verify();
  });
  it('exige foto y envía la guía como formulario multipart', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { can: (permiso: string) => permiso === 'LLEGADAS_REGISTRAR' },
        },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const page = fixture.componentInstance;
    page.form.numeroGuia = 'TG01-38359';
    page.form.cantidadDeclarada = 2;
    page.form.cantidadRecibida = 2;
    page.registrar();
    expect(page.fieldErrors().imagenes).toContain('foto');
    http.expectNone('/api/v1/llegadas/con-guia');
    page.imagenes = [new File(['foto'], 'guia.jpg', { type: 'image/jpeg' })];
    page.registrar();
    const request = http.expectOne('/api/v1/llegadas/con-guia');
    expect(request.request.body instanceof FormData).toBe(true);
    expect((request.request.body as FormData).get('numeroGuia')).toBe('TG01-38359');
    expect((request.request.body as FormData).getAll('imagenes').length).toBe(1);
    request.flush({ id: 5, numeroGuia: 'TG01-38359' });
    http.verify();
  });
  it('lista todas las guías en páginas de diez y combina filtros', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { can: (permiso: string) => permiso === 'INVENTARIO_CONSULTAR' },
        },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne(
        (req) =>
          req.url === '/api/v1/llegadas/pagina' &&
          req.params.get('pagina') === '0' &&
          req.params.get('numeroGuia') === '' &&
          req.params.get('estado') === '',
      )
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 21, totalPaginas: 3 });
    const page = fixture.componentInstance;
    expect(page.paginaLlegadas()?.totalPaginas).toBe(3);
    page.numeroGuia = 'GR-';
    page.fechaFiltro = '2026-11-27';
    page.receptorFiltro = 'admin';
    page.estadoFiltro = 'CONFIRMADA';
    page.listar(0);
    http
      .expectOne(
        (req) =>
          req.params.get('numeroGuia') === 'GR-' &&
          req.params.get('pagina') === '0' &&
          req.params.get('fecha') === '2026-11-27' &&
          !req.params.has('cantidad') &&
          req.params.get('receptor') === 'admin' &&
          req.params.get('estado') === 'CONFIRMADA',
      )
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 11, totalPaginas: 2 });
    page.listar(1);
    http
      .expectOne(
        (req) => req.params.get('numeroGuia') === 'GR-' && req.params.get('pagina') === '1',
      )
      .flush({ items: [], pagina: 1, tamano: 10, totalElementos: 11, totalPaginas: 2 });
    expect(page.paginaLlegadas()?.pagina).toBe(1);
    page.limpiarFiltros();
    http
      .expectOne(
        (req) =>
          req.params.get('estado') === '' &&
          req.params.get('numeroGuia') === '' &&
          req.params.get('pagina') === '0',
      )
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 2, totalPaginas: 1 });
    expect(page.estadoFiltro).toBe('');
    expect(page.paginaLlegadas()?.totalElementos).toBe(2);
    http.verify();
  });

  it('restaura una guía desde papelera y actualiza el listado', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    const page = fixture.componentInstance;
    page.abrirPapelera();
    http
      .expectOne('/api/v1/llegadas/papelera')
      .flush([
        {
          id: 9,
          numeroGuia: 'TG01-38359',
          eliminadoEn: '2026-11-27T10:00:00Z',
          eliminadoPor: 'almacen',
          motivo: 'Registro duplicado',
          venceEn: '2026-12-27T10:00:00Z',
        },
      ]);
    http
      .expectOne(
        (req) => req.url === '/api/v1/llegadas/retiros' && req.params.get('pagina') === '0',
      )
      .flush([]);
    expect(page.papelera().length).toBe(1);
    page.restaurar(page.papelera()[0]);
    http.expectOne('/api/v1/llegadas/9/restaurar').flush(null);
    http.expectOne('/api/v1/llegadas/papelera').flush([]);
    http.expectOne((req) => req.url === '/api/v1/llegadas/retiros').flush([]);
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 1, totalPaginas: 1 });
    expect(page.papelera().length).toBe(0);
    http.verify();
  });

  it('solo reemplaza fotos después de habilitar edición y guardar cambios', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    const page = fixture.componentInstance;
    page.detail.set({
      llegada: {
        id: 6,
        numeroGuia: 'TG01-38359',
        fechaLlegada: '2026-11-27T10:00:00Z',
        receptorUsuario: 'almacen',
        cantidadDeclarada: 2,
        cantidadRecibida: 2,
        observacion: null,
        estadoRegistro: 'PENDIENTE',
      },
      fichas: [],
      cantidadFichas: 0,
      diferenciaInformativa: 2,
      confirmadoPor: null,
      confirmadoEn: null,
    });
    page.detalleAbierto.set(true);
    fixture.detectChanges();
    const detalleVisible = fixture.nativeElement.querySelector(
      '.registered-guide-dialog',
    ) as HTMLElement;
    expect(detalleVisible.querySelector('.inline-photo-editor')).toBeNull();
    page.abrirEdicionFotos();
    expect(page.confirmacionFotosAbierta()).toBe(true);
    const foto = new File(['foto'], 'guia-corregida.jpg', { type: 'image/jpeg' });
    page.seleccionarFotosCorreccion({
      target: { files: [foto], value: 'seleccionada' },
    } as unknown as Event);
    expect(page.fotosPendientes).toEqual([]);
    http.expectNone('/api/v1/llegadas/6/guias');
    page.confirmarEdicionFotos();
    fixture.detectChanges();
    expect(detalleVisible.querySelector('.inline-photo-editor')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.photo-replace-dialog .inline-photo-editor'),
    ).not.toBeNull();
    page.seleccionarFotosCorreccion({
      target: { files: [foto], value: 'seleccionada' },
    } as unknown as Event);
    expect(page.fotosPendientes).toHaveLength(1);
    page.cerrarEdicionFotos();
    expect(page.fotosPendientes).toEqual([]);
    http.expectNone('/api/v1/llegadas/6/guias');
    page.abrirEdicionFotos();
    page.confirmarEdicionFotos();
    page.seleccionarFotosCorreccion({
      target: { files: [foto], value: 'seleccionada' },
    } as unknown as Event);
    page.guardarCorreccionFotos();
    const request = http.expectOne('/api/v1/llegadas/6/guias');
    expect(request.request.method).toBe('PUT');
    expect((request.request.body as FormData).getAll('imagenes')).toHaveLength(1);
    request.flush(null);
    http.expectOne('/api/v1/llegadas/6/guias').flush([]);
    http.expectOne('/api/v1/llegadas/6/historial').flush([]);
    expect(page.fotosEditando()).toBe(false);
    expect(page.confirmacionFotosAbierta()).toBe(false);
    page.detail.set({
      llegada: { ...page.detail()!.llegada, estadoRegistro: 'CONFIRMADA' },
      fichas: [],
      cantidadFichas: 0,
      diferenciaInformativa: 0,
      confirmadoPor: 'inventarios',
      confirmadoEn: '2026-11-27T11:00:00Z',
    });
    page.abrirEdicionFotos();
    expect(page.confirmacionFotosAbierta()).toBe(false);
    http.verify();
  });

  it('usa la barra de filtros estándar con estado rápido, panel avanzado y chips', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { can: (permiso: string) => permiso === 'INVENTARIO_CONSULTAR' },
        },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    fixture.detectChanges();
    const barra = fixture.nativeElement.querySelector('.arrival-toolbar') as HTMLElement;
    const toggle = barra.querySelector('.filter-toggle') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(barra.querySelector('#arrival-filters')).not.toBeNull();
    expect(barra.querySelectorAll('#arrival-filters label')).toHaveLength(2);
    const estados = barra.querySelectorAll('.im-segmented button');
    expect(estados).toHaveLength(3);
    (estados[1] as HTMLButtonElement).click();
    http
      .expectOne((req) => req.params.get('estado') === 'PENDIENTE')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    fixture.detectChanges();
    expect(barra.querySelectorAll('.chip')).toHaveLength(1);
    (barra.querySelector('.clear-filters') as HTMLButtonElement).click();
    http
      .expectOne((req) => req.params.get('estado') === '')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    fixture.detectChanges();
    expect(barra.querySelectorAll('.chip')).toHaveLength(0);
    http.verify();
  });

  it('cierra el detalle antes de pedir el motivo y retira la guía seleccionada', () => {
    TestBed.configureTestingModule({
      imports: [LlegadasPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(LlegadasPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 1, totalPaginas: 1 });
    const page = fixture.componentInstance;
    const detalle = {
      llegada: {
        id: 6,
        numeroGuia: 'TG01-38359',
        fechaLlegada: '2026-11-27T10:00:00Z',
        receptorUsuario: 'almacen',
        cantidadDeclarada: 2,
        cantidadRecibida: 2,
        observacion: null,
        estadoRegistro: 'PENDIENTE' as const,
      },
      fichas: [],
      cantidadFichas: 0,
      diferenciaInformativa: 2,
      confirmadoPor: null,
      confirmadoEn: null,
    };
    page.detail.set(detalle);
    page.detalleAbierto.set(true);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.registered-guide-dialog .guide-overview'),
    ).not.toBeNull();
    expect(
      fixture.nativeElement.querySelector('.registered-guide-dialog .linked-bikes'),
    ).not.toBeNull();
    page.abrirRetiro();
    fixture.detectChanges();
    expect(page.detalleAbierto()).toBe(false);
    expect(page.detail()).toBeNull();
    expect(page.retiroAbierto()).toBe(true);
    expect(fixture.nativeElement.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('#retirar-guia-titulo')?.textContent).toContain(
      'TG01-38359',
    );
    (
      fixture.nativeElement.querySelector('.dialog-actions .secondary-button') as HTMLButtonElement
    ).click();
    expect(page.detalleAbierto()).toBe(true);
    expect(page.retiroAbierto()).toBe(false);
    expect(page.retiroGuiaId).toBeNull();
    http.expectNone('/api/v1/llegadas/6');
    http.expectOne('/api/v1/llegadas/6/detalle').flush(detalle);
    http.expectOne('/api/v1/llegadas/6/guias').flush([]);
    http.expectOne('/api/v1/llegadas/6/historial').flush([]);
    page.cerrarDetalle();
    page.detail.set(detalle);
    page.detalleAbierto.set(true);
    page.abrirRetiro();
    fixture.detectChanges();
    (
      fixture.nativeElement.querySelector(
        '.correction-overlay .im-dialog-close',
      ) as HTMLButtonElement
    ).click();
    expect(page.detalleAbierto()).toBe(false);
    expect(page.retiroAbierto()).toBe(false);
    page.detail.set(detalle);
    page.detalleAbierto.set(true);
    page.abrirRetiro();
    page.motivoRetiro = 'La foto no corresponde a esta guía';
    page.retirar();
    const request = http.expectOne('/api/v1/llegadas/6');
    expect(request.request.method).toBe('DELETE');
    expect(request.request.body).toEqual({ motivo: 'La foto no corresponde a esta guía' });
    request.flush(null);
    http
      .expectOne((req) => req.url === '/api/v1/llegadas/pagina')
      .flush({ items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 0 });
    expect(page.retiroAbierto()).toBe(false);
    expect(page.retiroGuiaId).toBeNull();
    http.verify();
  });

  describe('consultas concurrentes', () => {
    const llegada = (id = 7) => ({
      id,
      numeroGuia: `GR-${id}`,
      fechaLlegada: '2026-11-24T14:30:00Z',
      receptorUsuario: 'almacen',
      cantidadDeclarada: 3,
      cantidadRecibida: 3,
      observacion: null,
      estadoRegistro: 'PENDIENTE' as const,
    });
    const vacia = { items: [], pagina: 0, tamano: 10, totalElementos: 0, totalPaginas: 2 };
    function configurar() {
      TestBed.configureTestingModule({
        imports: [LlegadasPage],
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
          {
            provide: AuthService,
            useValue: { can: (permiso: string) => permiso === 'INVENTARIO_CONSULTAR' },
          },
        ],
      });
      const fixture = TestBed.createComponent(LlegadasPage);
      const http = TestBed.inject(HttpTestingController);
      fixture.detectChanges();
      http.expectOne((req) => req.url === '/api/v1/llegadas/pagina').flush(vacia);
      return { fixture, http, page: fixture.componentInstance };
    }
    afterEach(() => vi.useRealTimers());

    it('cambiar de página descarta la búsqueda automática pendiente', () => {
      vi.useFakeTimers();
      const { http, page } = configurar();
      page.buscarGuia('GR-2');
      page.listar(1);
      http.expectOne((req) => req.params.get('pagina') === '1').flush({ ...vacia, pagina: 1 });
      vi.advanceTimersByTime(500);
      http.expectNone((req) => req.url === '/api/v1/llegadas/pagina');
      expect(page.paginaLlegadas()?.pagina).toBe(1);
      http.verify();
    });

    it('cancela el listado anterior cuando se pide otro', () => {
      const { http, page } = configurar();
      page.listar(0);
      const anterior = http.expectOne((req) => req.url === '/api/v1/llegadas/pagina');
      page.elegirEstado('CONFIRMADA');
      expect(anterior.cancelled).toBe(true);
      http.expectOne((req) => req.params.get('estado') === 'CONFIRMADA').flush(vacia);
      http.verify();
    });

    it('separa la carga y el error del detalle de los del listado y de las fotos', () => {
      const { fixture, http, page } = configurar();
      page.listar(0);
      page.abrir(llegada());
      expect(page.detailBusy()).toBe(true);
      http.expectOne((req) => req.url === '/api/v1/llegadas/pagina').flush(vacia);
      expect(page.searchBusy()).toBe(false);
      expect(page.detailBusy()).toBe(true);
      http.expectOne('/api/v1/llegadas/7/detalle').flush({}, { status: 500, statusText: 'Error' });
      fixture.detectChanges();
      expect(page.detailError()).toContain('servidor');
      expect(page.fotosError()).toBe('');
      expect(page.detailBusy()).toBe(false);
      http.verify();
    });

    it('cancela el detalle anterior al cambiar de guía o cerrar la ventana', () => {
      const { http, page } = configurar();
      page.abrir(llegada(7));
      const anterior = http.expectOne('/api/v1/llegadas/7/detalle');
      page.abrir(llegada(8));
      expect(anterior.cancelled).toBe(true);
      const actual = http.expectOne('/api/v1/llegadas/8/detalle');
      page.cerrarDetalle();
      expect(actual.cancelled).toBe(true);
      expect(page.detalleAbierto()).toBe(false);
      expect(page.detailBusy()).toBe(false);
      http.verify();
    });

    it('conserva las fotos válidas si otra falla y libera sus URL al cerrar', () => {
      const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:foto-1');
      const liberar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      const { http, page } = configurar();
      page.abrir(llegada());
      http
        .expectOne('/api/v1/llegadas/7/detalle')
        .flush({
          llegada: llegada(),
          fichas: [],
          cantidadFichas: 0,
          diferenciaInformativa: 3,
          confirmadoPor: null,
          confirmadoEn: null,
        });
      http.expectOne('/api/v1/llegadas/7/historial').flush([]);
      http.expectOne('/api/v1/llegadas/7/guias').flush([
        { id: 1, orden: 1, nombreArchivo: 'pagina-1.jpg', tipoMime: 'image/jpeg', tamano: 20 },
        { id: 2, orden: 2, nombreArchivo: 'pagina-2.jpg', tipoMime: 'image/jpeg', tamano: 20 },
      ]);
      http
        .expectOne('/api/v1/llegadas/7/guias/1')
        .flush(new Blob(['foto'], { type: 'image/jpeg' }));
      http
        .expectOne('/api/v1/llegadas/7/guias/2')
        .flush(new Blob([]), { status: 500, statusText: 'Error' });
      expect(page.fotos().map((f) => f.nombreArchivo)).toEqual(['pagina-1.jpg']);
      expect(page.fotosError()).toContain('demás continúan disponibles');
      expect(page.fotosCargando()).toBe(false);
      page.cerrarDetalle();
      expect(liberar).toHaveBeenCalledWith('blob:foto-1');
      crear.mockRestore();
      liberar.mockRestore();
      http.verify();
    });
  });
});

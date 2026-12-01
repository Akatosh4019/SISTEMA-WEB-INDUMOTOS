import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/auth/auth.service';
import { DiferenciasPanel } from './diferencias.panel';

describe('DiferenciasPanel', () => {
  it('lista casos por estado y resuelve uno pendiente', () => {
    TestBed.configureTestingModule({
      imports: [DiferenciasPanel],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            can: (p: string) => ['DIFERENCIAS_CONSULTAR', 'DIFERENCIAS_RESOLVER'].includes(p),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(DiferenciasPanel);
    const http = TestBed.inject(HttpTestingController);
    const panel = fixture.componentInstance;
    let pendientes = -1;
    panel.pendientes.subscribe((n) => (pendientes = n));
    fixture.detectChanges();
    const caso = {
      id: 5,
      motocicletaId: 4,
      chasis: 'IND-0004',
      campo: 'chasisCompleto',
      valorObservado: 'IND-0005',
      descripcion: 'No coincide con la DUA',
      estado: 'PENDIENTE',
      reportante: 'facturacion',
      reportadaEn: '2026-11-27T10:00:00Z',
      valorAnterior: null,
      valorCorregido: null,
      fuente: null,
      resolucion: null,
      resolutor: null,
      resueltaEn: null,
    };
    http
      .expectOne(
        (req) => req.url === '/api/v1/diferencias' && req.params.get('estado') === 'PENDIENTE',
      )
      .flush({ items: [caso], pagina: 0, totalElementos: 1 });
    expect(pendientes).toBe(1);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Chasis completo');
    panel.abrirCaso(caso);
    panel.fuente = 'DUA 118-2026';
    panel.resolucion = 'Se revisó la DUA y el chasis físico.';
    panel.resolver();
    const req = http.expectOne('/api/v1/diferencias/5/resolucion');
    expect(req.request.body).toEqual({
      valorCorregido: 'IND-0005',
      fuente: 'DUA 118-2026',
      resolucion: 'Se revisó la DUA y el chasis físico.',
    });
    req.flush(null);
    http
      .expectOne((req2) => req2.url === '/api/v1/diferencias')
      .flush({ items: [], pagina: 0, totalElementos: 0 });
    expect(panel.caso()).toBeNull();
    panel.elegirEstado('RESUELTA');
    http
      .expectOne((r) => r.params.get('estado') === 'RESUELTA')
      .flush({ items: [], pagina: 0, totalElementos: 3 });
    expect(pendientes).toBe(0);
    http.verify();
  });

  const crear = (rolCodigo: string) => {
    TestBed.configureTestingModule({imports:[DiferenciasPanel],providers:[provideHttpClient(),provideHttpClientTesting(),
      {provide:AuthService,useValue:{can:() => true, access:() => ({usuarioId:1,nombreUsuario:'u',rolCodigo,permisos:[]})}}]});
    const fixture = TestBed.createComponent(DiferenciasPanel);
    return { fixture, panel: fixture.componentInstance, http: TestBed.inject(HttpTestingController) };
  };
  const caso = (id: number, estado: string) => ({id,motocicletaId:4,chasis:'IND-0004',campo:'color',valorObservado:'ROJO',descripcion:'No coincide',
    estado,reportante:'lcastro',reportadaEn:'2026-11-27T10:00:00Z',valorAnterior:null,valorCorregido:null,fuente:null,resolucion:null,resolutor:null,resueltaEn:null});

  it('muestra un mensaje de lista vacía acorde al filtro y a lo que ve cada rol', () => {
    const { fixture, panel, http } = crear('FACTURACION');
    fixture.detectChanges();
    http.expectOne(r => r.params.get('estado') === 'PENDIENTE').flush({items:[],pagina:0,totalElementos:0});
    fixture.detectChanges();
    const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto()).toContain('No hay diferencias pendientes');
    expect(texto()).toContain('Las diferencias que reportes aparecerán aquí');
    panel.elegirEstado('RESUELTA');
    http.expectOne(r => r.params.get('estado') === 'RESUELTA').flush({items:[],pagina:0,totalElementos:0});
    fixture.detectChanges();
    expect(texto()).toContain('Aún no hay casos resueltos');
    expect(texto()).not.toContain('Cuando Facturación reporte'); // a Facturación no se le habla en tercera persona
    expect(panel.veTodos()).toBe(false);
    http.verify();
  });

  it('Inventarios ve el mensaje de quien revisa los reportes', () => {
    const { fixture, panel, http } = crear('INVENTARIOS');
    fixture.detectChanges();
    http.expectOne(r => r.params.get('estado') === 'PENDIENTE').flush({items:[],pagina:0,totalElementos:0});
    expect(panel.veTodos()).toBe(true);
    expect(panel.vacio().detalle).toContain('Cuando Facturación reporte');
    http.verify();
  });

  it('al resolver desde Todas actualiza el contador de pendientes de la pestaña', () => {
    const { fixture, panel, http } = crear('INVENTARIOS');
    let pendientes = -1;
    panel.pendientes.subscribe(n => pendientes = n);
    fixture.detectChanges();
    http.expectOne(r => r.params.get('estado') === 'PENDIENTE').flush({items:[caso(5,'PENDIENTE')],pagina:0,totalElementos:1});
    expect(pendientes).toBe(1);
    panel.elegirEstado('TODAS');
    http.expectOne(r => r.params.get('estado') === 'TODAS').flush({items:[caso(5,'PENDIENTE'),caso(6,'RESUELTA')],pagina:0,totalElementos:2});
    panel.abrirCaso(caso(5,'PENDIENTE'));
    panel.fuente = 'DUA 118-2026'; panel.resolucion = 'Se revisó la DUA.';
    panel.resolver();
    http.expectOne('/api/v1/diferencias/5/resolucion').flush(null);
    http.expectOne(r => r.params.get('estado') === 'TODAS').flush({items:[caso(5,'RESUELTA'),caso(6,'RESUELTA')],pagina:0,totalElementos:2});
    http.expectOne(r => r.params.get('estado') === 'PENDIENTE').flush({items:[],pagina:0,totalElementos:0});
    expect(pendientes).toBe(0);
    http.verify();
  });

  it('si la página queda vacía tras resolver, vuelve a la última página con casos', () => {
    const { fixture, panel, http } = crear('INVENTARIOS');
    fixture.detectChanges();
    http.expectOne(r => r.params.get('estado') === 'PENDIENTE').flush({items:[caso(1,'PENDIENTE')],pagina:0,totalElementos:11});
    panel.cargar(1);
    http.expectOne(r => r.params.get('pagina') === '1').flush({items:[],pagina:1,totalElementos:10});
    http.expectOne(r => r.params.get('pagina') === '0').flush({items:[caso(1,'PENDIENTE')],pagina:0,totalElementos:10});
    expect(panel.pagina()).toBe(0);
    expect(panel.casos()?.items.length).toBe(1);
    http.verify();
  });
});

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
});

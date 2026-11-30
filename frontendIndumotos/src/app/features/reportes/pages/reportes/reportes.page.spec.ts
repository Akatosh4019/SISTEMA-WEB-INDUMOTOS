import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Reporte } from '../../models/reportes.model';
import { ReportesPage, topeEje } from './reportes.page';

const reporte: Reporte = {
  periodo: 'MES', desde: '2026-10-30', hasta: '2026-11-28', unidadesVendidas: 4, importeTotal: 40000,
  masVendidos: [{ marca: 'Honda', modelo: 'CB 190R', cantidad: 3, importe: 29400 }],
  menosVendidos: [{ marca: 'Bajaj', modelo: 'Pulsar N 250', cantidad: 0, importe: 0 }],
  porTienda: [{ tienda: 'Tienda norte', cantidad: 3, importe: 30000 }, { tienda: 'Tienda sur', cantidad: 1, importe: 10000 }],
  serie: [{ fecha: '2026-11-27', cantidad: 1 }, { fecha: '2026-11-28', cantidad: 3 }],
  stock: [{ marca: 'Honda', modelo: 'CB 190R', total: 5, enAlmacen: 2, enTienda: 1, enCamino: 1, otrasSedes: 1 }],
  porSede: [{ sede: 'Almacén Puruchuco', tipo: 'ALMACEN', enSede: 2, llegando: 0 }, { sede: 'Tienda norte', tipo: 'TIENDA', enSede: 1, llegando: 1 },
    { sede: 'Taller Puruchuco', tipo: 'TALLER', enSede: 1, llegando: 0 }]
};

function crear(vista?: string) {
  TestBed.configureTestingModule({ imports: [ReportesPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
    { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap(vista ? { vista } : {})) } }] });
  const fixture = TestBed.createComponent(ReportesPage);
  const http = TestBed.inject(HttpTestingController);
  return { fixture, http, page: fixture.componentInstance };
}

describe('ReportesPage', () => {
  it('carga 30 días por defecto, resume y cambia de periodo', () => {
    const { fixture, http, page } = crear();
    http.expectOne('/api/v1/reportes/ventas?periodo=MES').flush(reporte);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Honda CB 190R');
    expect(page.precioPromedio()).toBe(10000);
    expect(page.stockTotal()).toBe(5);
    expect(page.porcentajeTienda(reporte.porTienda[1])).toBeCloseTo(33.33, 1);
    expect(fixture.nativeElement.querySelectorAll('path.bar').length).toBe(2);

    page.vistaModelos.set('menos'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Pulsar N 250');

    page.cambiar('ANIO');
    http.expectOne('/api/v1/reportes/ventas?periodo=ANIO').flush({ ...reporte, periodo: 'ANIO', serie: [{ fecha: '2026-11-01', cantidad: 4 }] });
    expect(page.etiquetaLarga('2026-11-01')).toBe('Nov 2026');
    http.verify();
  });

  it('ofrece los datos del gráfico como tabla y avisa cuando no hubo ventas', () => {
    const { fixture, http, page } = crear();
    http.expectOne(r => r.url === '/api/v1/reportes/ventas').flush({ ...reporte, unidadesVendidas: 0, importeTotal: 0, serie: [{ fecha: '2026-11-28', cantidad: 0 }] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hubo ventas en este periodo');
    expect(page.precioPromedio()).toBe(0);
    page.verTabla.set(true); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('table')?.textContent).toContain('28 Nov');
  });

  it('la pestaña Rotación y stock no pide las ventas y muestra su propia tabla', () => {
    const { fixture, http, page } = crear('rotacion');
    fixture.detectChanges();
    expect(page.vista()).toBe('rotacion');
    expect(page.tituloInforme()).toBe('Rotación y stock mínimo');
    http.expectNone(r => r.url === '/api/v1/reportes/ventas');
    http.expectOne('/api/v1/reportes/rotacion?dias=90');
    expect(fixture.nativeElement.querySelector('.im-tab.active')?.textContent).toContain('Rotación y stock');
    http.verify();
  });

  it('muestra el stock por sede con su total', () => {
    const { fixture, http, page } = crear();
    http.expectOne('/api/v1/reportes/ventas?periodo=MES').flush(reporte);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Stock por sede');
    expect(el.textContent).toContain('Taller Puruchuco');
    expect(page.totalSedes()).toEqual({ enSede: 4, llegando: 1 });
    http.verify();
  });

  it('usa topes de eje redondos y pares', () => {
    expect(topeEje(0)).toBe(4);
    expect(topeEje(5)).toBe(6);
    expect(topeEje(13)).toBe(20);
    expect(topeEje(45)).toBe(60);
    expect(topeEje(100)).toBe(100);
  });
});

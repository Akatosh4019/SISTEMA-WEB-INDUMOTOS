import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { aCsv, celdaSegura } from '../../../../shared/utils/csv';
import { RotacionStockComponent } from './rotacion-stock.component';
import { ReporteRotacion } from '../../models/rotacion-stock.model';

const reporte: ReporteRotacion = {
  dias: 90, desde: '2026-09-01', hasta: '2026-11-29', criterio: 'Criterio inicial por confirmar con la empresa.',
  tienda: null, tiendas: [{ id: 2, nombre: 'Tienda Puruchuco' }, { id: 5, nombre: 'Tienda norte' }],
  resumen: { alta: 1, media: 1, baja: 0, sinVentas: 1, alertasTienda: 1, conFaltante: 1 },
  modelos: [
    { marca: 'Honda', modelo: 'CB 190R', rotacion: 'ALTA', vendidas: 9, ventaMensual: 3, enAlmacen: 2, enTienda: 0, enCamino: 0, stock: 2,
      minimoSugerido: 3, faltante: 1, sinStockEnTienda: true, tiendasSinStock: ['Tienda Puruchuco', 'Tienda norte'] },
    { marca: 'Bajaj', modelo: 'Pulsar NS 200', rotacion: 'MEDIA', vendidas: 3, ventaMensual: 1, enAlmacen: 1, enTienda: 2, enCamino: 0, stock: 3,
      minimoSugerido: 1, faltante: 0, sinStockEnTienda: false, tiendasSinStock: [] },
    { marca: 'Ronco', modelo: 'Thor 150', rotacion: 'SIN_VENTAS', vendidas: 0, ventaMensual: 0, enAlmacen: 4, enTienda: 0, enCamino: 0, stock: 4,
      minimoSugerido: 0, faltante: 0, sinStockEnTienda: false, tiendasSinStock: [] }
  ]
};

function crear() {
  TestBed.configureTestingModule({ imports: [RotacionStockComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(RotacionStockComponent);
  const http = TestBed.inject(HttpTestingController);
  return { fixture, http, comp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
}

describe('Rotación y stock mínimo', () => {
  it('carga 90 días, avisa la alta rotación sin stock en tienda y filtra', () => {
    const { fixture, http, comp, el } = crear();
    http.expectOne('/api/v1/reportes/rotacion?dias=90').flush(reporte);
    fixture.detectChanges();
    expect(el.textContent).toContain('1 modelo de alta rotación falta en alguna tienda');
    expect(el.textContent).toContain('Falta en: Tienda Puruchuco, Tienda norte');
    expect(el.querySelectorAll('select option').length).toBe(3);
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(el.querySelector('tbody tr')?.classList).toContain('fila-alerta');

    comp.filtro.set('ALERTAS'); fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(1);
    comp.filtro.set('SIN_VENTAS'); fixture.detectChanges();
    expect(el.textContent).toContain('Thor 150');
    expect(el.textContent).not.toContain('CB 190R');

    comp.cambiarDias(30);
    http.expectOne('/api/v1/reportes/rotacion?dias=30').flush({ ...reporte, dias: 30 });
    http.verify();
  });

  it('muestra el error del servidor', () => {
    const { fixture, http, comp } = crear();
    http.expectOne(r => r.url === '/api/v1/reportes/rotacion').flush({ error: 'No tienes permiso' }, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(comp.error()).toBeTruthy();
  });
});

describe('Rotación por tienda', () => {
  it('pide la tienda elegida, vuelve a la primera página y lo dice en el PDF', () => {
    const { fixture, http, comp, el } = crear();
    http.expectOne('/api/v1/reportes/rotacion?dias=90').flush(reporte);
    comp.pagina.set(1);
    comp.cambiarTienda(5);
    expect(comp.pagina()).toBe(0);
    const deTienda: ReporteRotacion = { ...reporte, tienda: { id: 5, nombre: 'Tienda norte' },
      modelos: [{ ...reporte.modelos[0], tiendasSinStock: ['Tienda norte'] }] };
    http.expectOne('/api/v1/reportes/rotacion?dias=90&tiendaId=5').flush(deTienda);
    fixture.detectChanges();
    expect(el.textContent).toContain('no tiene motos en Tienda norte');
    expect(el.textContent).not.toContain('Falta en:');
    expect(comp.detalleInforme()).toContain('Tienda norte');
    comp.cambiarTienda(null);
    http.expectOne('/api/v1/reportes/rotacion?dias=90');
    http.verify();
  });
});

describe('Paginación de la rotación', () => {
  const muchos: ReporteRotacion = { ...reporte, modelos: Array.from({ length: 23 }, (_, i) => ({ ...reporte.modelos[1], modelo: `M${i + 1}` })) };

  it('muestra 10 por página, cambia de página y vuelve a la primera al filtrar', () => {
    const { fixture, http, comp, el } = crear();
    http.expectOne(r => r.url === '/api/v1/reportes/rotacion').flush(muchos);
    fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(10);
    expect(el.textContent).toContain('Mostrando 1–10 de 23 modelos');
    comp.irPagina(2); fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(el.textContent).toContain('Mostrando 21–23 de 23 modelos');
    comp.irPagina(5);
    expect(comp.pagina()).toBe(2);
    comp.elegirFiltro('MEDIA');
    expect(comp.pagina()).toBe(0);
  });

  it('al imprimir muestra todas las filas', () => {
    const { fixture, http, comp, el } = crear();
    http.expectOne(r => r.url === '/api/v1/reportes/rotacion').flush(muchos);
    comp.mostrarTodo.set(true); fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(23);
  });

  it('con 10 o menos modelos no muestra paginación', () => {
    const { fixture, http, el } = crear();
    http.expectOne(r => r.url === '/api/v1/reportes/rotacion').flush(reporte);
    fixture.detectChanges();
    expect(el.querySelector('.im-pager')).toBeNull();
  });
});

describe('CSV', () => {
  it('usa punto y coma, coma decimal y BOM para que Excel lo abra bien', () => {
    const csv = aCsv([['Modelo', 'Venta/mes'], ['CB 190R', 2.5]]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('Modelo;Venta/mes\r\nCB 190R;2,5');
  });

  it('neutraliza fórmulas y escapa separadores', () => {
    expect(celdaSegura('=HYPERLINK("http://x")')).toBe('"\'=HYPERLINK(""http://x"")"');
    expect(celdaSegura('+51 999')).toBe("'+51 999");
    expect(celdaSegura('Tienda; norte')).toBe('"Tienda; norte"');
    expect(celdaSegura(null)).toBe('');
    expect(celdaSegura(-3)).toBe('-3');
  });
});

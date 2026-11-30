import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModeloResumen } from '../../models/catalogo.model';
import { ModelosPage } from './modelos.page';

const muchos: ModeloResumen[] = Array.from({ length: 23 }, (_, i) => ({
  id: i + 1, marca: i < 12 ? 'Honda' : 'Yamaha', modelo: `Modelo ${String(i + 1).padStart(2, '0')}`, descripcion: '', activo: true,
  tieneImagen: true, colores: ['Rojo'], motorizacion: 'COMBUSTION', idTipo: null, tipoNombre: null, destacado: false, fotos: 1
}));

describe('Paginación de Modelos', () => {
  function crear() {
    TestBed.configureTestingModule({ imports: [ModelosPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const fixture = TestBed.createComponent(ModelosPage);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/v1/catalogo-modelos').flush(muchos);
    http.expectOne('/api/v1/catalogo-motocicletas').flush([]);
    http.expectOne(r => r.url === '/api/v1/catalogo-tipos').flush([]);
    fixture.detectChanges();
    // Las portadas se piden aparte; no influyen en la paginación.
    http.match(r => r.url.endsWith('/imagen')).forEach(r => r.flush(new Blob()));
    return { fixture, page: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('muestra 10 modelos por página con el paginador del sistema', () => {
    const { fixture, page, el } = crear();
    expect(el.querySelectorAll('tbody tr').length).toBe(10);
    expect(el.textContent).toContain('Mostrando 1–10 de 23 modelos');
    page.pagina.set(2); fixture.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(3);
    expect(el.textContent).toContain('Mostrando 21–23 de 23 modelos');
  });

  it('al buscar o filtrar vuelve a la primera página', () => {
    const { fixture, page, el } = crear();
    page.pagina.set(2); fixture.detectChanges();
    page.filtroMarca.set('Yamaha'); fixture.detectChanges();
    expect(page.pagina()).toBe(0);
    expect(el.textContent).toContain('Mostrando 1–10 de 11 modelos');
  });
});

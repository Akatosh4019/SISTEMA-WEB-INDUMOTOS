import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ModeloResumen, TipoMoto } from '../../core/catalogo';
import { ModelosPage } from './modelos.page';

const modelos: ModeloResumen[] = [
  { id: 1, marca: 'Honda', modelo: 'CB 190R', descripcion: '', activo: true, tieneImagen: false, colores: ['Rojo', 'Negro'],
    motorizacion: 'COMBUSTION', idTipo: 10, tipoNombre: 'Lineal', destacado: true, fotos: 2 },
  { id: 2, marca: 'Sunra', modelo: 'Robo S', descripcion: '', activo: true, tieneImagen: false, colores: ['Blanco'],
    motorizacion: 'ELECTRICA', idTipo: 20, tipoNombre: 'Scooter', destacado: false, fotos: 0 },
  { id: 3, marca: 'Honda', modelo: 'Wave', descripcion: '', activo: false, tieneImagen: false, colores: ['Azul'],
    motorizacion: null, idTipo: null, tipoNombre: null, destacado: false, fotos: 0 }
];
const tipos: TipoMoto[] = [
  { id: 10, nombre: 'Lineal', icono: 'bike', orden: 10, activo: true, modelos: 1 },
  { id: 20, nombre: 'Scooter', icono: 'bike', orden: 20, activo: true, modelos: 1 }
];

function crear() {
  TestBed.configureTestingModule({ imports: [ModelosPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(ModelosPage);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/catalogo-modelos').flush(modelos);
  http.expectOne('/api/v1/catalogo-motocicletas').flush([{ marca: 'Honda', modelo: 'CB 190R', color: 'Rojo' }]);
  http.expectOne(r => r.url === '/api/v1/catalogo-tipos' && r.params.get('incluirInactivos') === 'true').flush(tipos);
  fixture.detectChanges();
  return { fixture, http, page: fixture.componentInstance };
}

describe('ModelosPage', () => {
  it('resume y filtra los modelos por motorización, pendientes, búsqueda y tipo', () => {
    const { fixture, page } = crear();
    expect(page.stats()).toEqual({ total: 3, activos: 2, sinFicha: 1, sinFotos: 2, destacados: 1 });
    expect(fixture.nativeElement.textContent).toContain('Sunra Robo S');
    page.elegirRapido('ELECTRICA');
    expect(page.filtrados().map(m => m.id)).toEqual([2]);
    page.elegirRapido('pendientes');
    expect(page.filtrados().map(m => m.id)).toEqual([2, 3]);
    page.elegirRapido('todas'); page.busqueda.set('négro');
    expect(page.filtrados().map(m => m.id)).toEqual([1]);
    page.limpiar(); page.filtroTipo.set(20);
    expect(page.chips()).toEqual([{ key: 'tipo', label: 'Tipo', value: 'Scooter' }]);
    expect(page.resultado()).toBe('1 de 3 modelos');
  });

  it('registra una combinación nueva y guarda la muestra del color', () => {
    const { http, page } = crear();
    page.abrirAlta();
    page.nueva = { marca: 'Honda', modelo: 'CB 190R', color: 'Rojo', hex: '' };
    page.crear();
    expect(page.errorAlta()).toContain('ya está registrada');
    page.nueva = { marca: 'Honda', modelo: 'CB 190R', color: 'Gris mate', hex: '#5A5A5A' };
    page.crear();
    const alta = http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/catalogo-motocicletas');
    expect(alta.request.body).toEqual({ marca: 'Honda', modelo: 'CB 190R', color: 'Gris mate' });
    alta.flush({ marca: 'Honda', modelo: 'CB 190R', color: 'Gris mate' });
    http.expectOne('/api/v1/catalogo-modelos').flush(modelos);
    const color = http.expectOne('/api/v1/catalogo-modelos/1/colores');
    expect(color.request.body).toEqual({ color: 'Gris mate', colorHex: '#5A5A5A' });
    color.flush({});
    expect(page.creando()).toBe(false);
    expect(page.aviso()).toContain('Gris mate');
    http.expectOne('/api/v1/catalogo-modelos').flush(modelos);
    http.expectOne('/api/v1/catalogo-motocicletas').flush([]);
  });
});

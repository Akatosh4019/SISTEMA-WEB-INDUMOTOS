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
const rojo = { id: 1, marca: 'Honda', modelo: 'CB 190R', color: 'Rojo', habilitado: true };
const negro = { id: 2, marca: 'Honda', modelo: 'CB 190R', color: 'Negro', habilitado: false };
const combinaciones = [rojo, negro, { id: 3, marca: 'Sunra', modelo: 'Robo S', color: 'Blanco', habilitado: true }];

function crear() {
  TestBed.configureTestingModule({ imports: [ModelosPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const fixture = TestBed.createComponent(ModelosPage);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/catalogo-modelos').flush(modelos);
  http.expectOne('/api/v1/catalogo-motocicletas/administracion').flush(combinaciones);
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
    http.expectOne('/api/v1/catalogo-motocicletas/administracion').flush([]);
  });

  it('detecta como existente un color deshabilitado al registrar', () => {
    const { http, page } = crear();
    page.abrirAlta();
    page.nueva = { marca: 'honda', modelo: 'cb 190r', color: 'NEGRO', hex: '' };
    page.crear();
    expect(page.errorAlta()).toContain('ya está registrada');
    http.verify();
  });

  it('muestra el estado de cada color del modelo, ordenado, y cuenta los deshabilitados', () => {
    const { fixture, page } = crear();
    expect(page.deshabilitadosDe(modelos[0])).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('1 deshabilitado');
    page.abrirColores(modelos[0]);
    fixture.detectChanges();
    expect(page.combinacionesDelModelo().map(c => c.color)).toEqual(['Negro', 'Rojo']);
    const botones = [...document.querySelectorAll('.color-list button')].map(b => b.getAttribute('aria-label'));
    expect(botones).toEqual(['Habilitar Honda CB 190R Negro', 'Deshabilitar Honda CB 190R Rojo']);
  });

  it('persiste el cambio de estado de un color y evita envíos dobles', () => {
    const { http, page } = crear();
    page.cambiarEstadoColor(rojo);
    page.cambiarEstadoColor(negro);
    const req = http.expectOne('/api/v1/catalogo-motocicletas/1/estado');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ habilitado: false });
    expect(page.combinaciones().find(c => c.id === 1)?.habilitado).toBe(true);
    req.flush({ ...rojo, habilitado: false });
    expect(page.combinaciones().find(c => c.id === 1)?.habilitado).toBe(false);
    expect(page.cambiando()).toBeNull();
    expect(page.aviso()).toContain('deshabilitado');
    http.verify();
  });

  it('conserva el estado si el servidor rechaza el cambio', () => {
    const { http, page } = crear();
    page.cambiarEstadoColor(rojo);
    http.expectOne('/api/v1/catalogo-motocicletas/1/estado').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(page.combinaciones().find(c => c.id === 1)?.habilitado).toBe(true);
    expect(page.errorColores()).not.toBe('');
    expect(page.cambiando()).toBeNull();
  });
});

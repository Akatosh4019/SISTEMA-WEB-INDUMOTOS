import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ModeloDetalle, fichaVacia } from '../../models/catalogo.model';
import { ModeloEditorComponent } from './modelo-editor.component';

const detalle: ModeloDetalle = {
  id: 7, marca: 'Sunra', modelo: 'Robo S', descripcion: 'Scooter urbana', activo: true, tienePortada: false, tipoNombre: null,
  ficha: { ...fichaVacia(), motorizacion: 'COMBUSTION', cilindradaCc: 150, rendimientoKmGal: 110 },
  colores: [{ id: 12, nombre: 'Blanco', colorHex: null, activo: true }], fotos: []
};

describe('ModeloEditorComponent', () => {
  it('al cambiar a eléctrica descarta los datos de combustión y guarda datos y ficha', async () => {
    TestBed.configureTestingModule({ imports: [ModeloEditorComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ModeloEditorComponent);
    fixture.componentRef.setInput('id', 7);
    fixture.componentRef.setInput('tipos', [{ id: 20, nombre: 'Scooter', icono: 'bike', orden: 20, activo: true, modelos: 0 }]);
    const http = TestBed.inject(HttpTestingController);
    const editor = fixture.componentInstance;
    let mensaje = '';
    editor.guardado.subscribe(m => mensaje = m);
    fixture.detectChanges();
    http.expectOne('/api/v1/catalogo-modelos/7').flush(detalle);
    fixture.detectChanges();
    expect(editor.titulo()).toBe('Sunra Robo S');

    editor.seccion.set('ficha'); fixture.detectChanges(); await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('input[placeholder="150"]')).not.toBeNull();
    editor.elegirMotorizacion('ELECTRICA');
    editor.ficha = { ...editor.ficha, idTipo: 20, autonomiaKm: 60, bateria: '' };
    fixture.detectChanges(); await fixture.whenStable();
    expect(el.querySelector('input[placeholder="60"]')).not.toBeNull();
    expect(el.querySelector('input[placeholder="150"]')).toBeNull();

    editor.guardar();
    const datos = http.expectOne(r => r.method === 'PUT' && r.url === '/api/v1/catalogo-modelos/7');
    expect((datos.request.body as FormData).get('descripcion')).toBe('Scooter urbana');
    datos.flush({});
    const ficha = http.expectOne('/api/v1/catalogo-modelos/7/ficha');
    expect(ficha.request.body).toEqual(expect.objectContaining({ motorizacion: 'ELECTRICA', idTipo: 20, autonomiaKm: 60,
      cilindradaCc: null, rendimientoKmGal: null, bateria: null }));
    ficha.flush({});
    expect(mensaje).toBe('Sunra Robo S actualizado.');
    http.verify();
  });

  it('desactiva un color sin cambiar el estado del modelo', () => {
    TestBed.configureTestingModule({ imports: [ModeloEditorComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ModeloEditorComponent);
    fixture.componentRef.setInput('id', 7);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/catalogo-modelos/7').flush(detalle);

    const editor = fixture.componentInstance;
    editor.cambiarEstadoColor(12, false);
    const cambio = http.expectOne('/api/v1/catalogo-motocicletas/12/estado');
    expect(cambio.request.method).toBe('PUT');
    expect(cambio.request.body).toEqual({ activo: false });
    cambio.flush({ activo: false });
    expect(editor.detalle()?.colores[0].activo).toBe(false);
    expect(editor.detalle()?.activo).toBe(true);
    http.verify();
  });

  it('pide confirmación antes de eliminar una foto', () => {
    TestBed.configureTestingModule({ imports: [ModeloEditorComponent], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(ModeloEditorComponent);
    fixture.componentRef.setInput('id', 7);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const foto = { id: 3, color: null, orden: 1, mime: 'image/jpeg', tamano: 1000, subidoEn: '2026-11-28T10:00:00Z' };
    http.expectOne('/api/v1/catalogo-modelos/7').flush({ ...detalle, fotos: [foto] });
    http.expectOne('/api/v1/catalogo-modelos/7/fotos/3').flush(new Blob(['x']));
    const editor = fixture.componentInstance;
    editor.eliminarFoto(foto);
    http.expectNone('/api/v1/catalogo-modelos/7/fotos/3');
    expect(editor.confirmarBorrado()).toBe(3);
    editor.eliminarFoto(foto);
    http.expectOne(r => r.method === 'DELETE').flush(null);
    expect(editor.detalle()!.fotos).toEqual([]);
    http.verify();
  });
});

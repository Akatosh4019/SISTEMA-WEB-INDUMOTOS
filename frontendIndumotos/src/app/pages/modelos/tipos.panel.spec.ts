import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TiposPanel } from './tipos.panel';

describe('TiposPanel', () => {
  it('crea un tipo con el siguiente orden y valida el nombre', () => {
    TestBed.configureTestingModule({ imports: [TiposPanel], providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(TiposPanel);
    fixture.componentRef.setInput('tipos', [{ id: 1, nombre: 'Lineal', icono: 'bike', orden: 10, activo: true, modelos: 4 }]);
    const http = TestBed.inject(HttpTestingController);
    const panel = fixture.componentInstance;
    let mensaje = '';
    panel.cambiado.subscribe(m => mensaje = m);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('4 modelos');

    panel.nuevo();
    expect(panel.form()!.orden).toBe(20);
    panel.guardar();
    expect(panel.error()).toContain('al menos 2');
    panel.form.update(f => ({ ...f!, nombre: '  Cuatrimoto ' }));
    panel.elegirIcono('mountain');
    panel.guardar();
    const req = http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/catalogo-tipos');
    expect(req.request.body).toEqual({ nombre: 'Cuatrimoto', icono: 'mountain', orden: 20, activo: true });
    req.flush({ id: 2, nombre: 'Cuatrimoto', icono: 'mountain', orden: 20, activo: true, modelos: 0 });
    expect(panel.form()).toBeNull();
    expect(mensaje).toBe('Tipo «Cuatrimoto» creado.');
    http.verify();
  });
});

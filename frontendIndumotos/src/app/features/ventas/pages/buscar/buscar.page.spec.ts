import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../../core/auth/auth.service';
import { MotoVenta } from '../../models/ventas.model';
import { BuscarMotosPage } from './buscar.page';

const moto: MotoVenta = { id: 1, marca: 'RONCO', modelo: 'CITY', color: 'GRIS', chasisVista: '**** 1234', ubicacion: 'Tienda Puruchuco',
  preparacion: 'EN_CAJA', disponibilidad: 'DISPONIBLE', motivo: null, puedeSolicitar: true, solicitudPropiaActiva: false,
  solicitudesActivas: 1, actualizadoEn: null };

function crear() {
  TestBed.configureTestingModule({ imports: [BuscarMotosPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  TestBed.inject(AuthService).access.set({ usuarioId: 5, nombreUsuario: 'sixto', rolCodigo: 'COMERCIAL',
    permisos: [{ codigo: 'COMERCIAL_BUSCAR', permitido: true }, { codigo: 'VENTA_SOLICITAR', permitido: true }] });
  const fixture = TestBed.createComponent(BuscarMotosPage);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/comercial/opciones').flush([{ marca: 'RONCO', modelo: 'CITY', color: 'GRIS' }]);
  fixture.detectChanges();
  return { fixture, http, page: fixture.componentInstance };
}

describe('BuscarMotosPage', () => {
  it('no consulta sin filtros ni con menos de 4 caracteres del chasis, y busca por marca', () => {
    const { fixture, http, page } = crear();
    expect(fixture.nativeElement.textContent).toContain('Encuentra la moto que necesitas');
    page.filtros.update(f => ({ ...f, chasis: '12' }));
    page.buscar(0);
    http.expectNone(r => r.url === '/api/v1/comercial/motos');
    expect(page.pista()).toContain('últimos 4');
    page.filtros.update(f => ({ ...f, chasis: '' }));
    page.elegirMarca('RONCO');
    http.expectOne(r => r.url === '/api/v1/comercial/motos' && r.params.get('marca') === 'RONCO').flush({ items: [moto], pagina: 0, totalElementos: 1 });
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('**** 1234');
    expect(texto).toContain('1 activa');
    expect(page.chips()).toEqual([{ key: 'marca', label: 'Marca', value: 'RONCO' }]);
    http.verify();
  });

  it('solicita la moto avisando que otro vendedor ya la pidió', () => {
    const { fixture, http, page } = crear();
    page.elegirMarca('RONCO');
    http.expectOne(r => r.url === '/api/v1/comercial/motos').flush({ items: [moto], pagina: 0, totalElementos: 1 });
    page.abrir(moto); page.requiereArmado = true; page.observacion = ' Cliente espera ';
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Otro vendedor ya la pidió');
    page.solicitar();
    const req = http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/comercial/solicitudes');
    expect(req.request.body).toEqual({ motocicletaId: 1, requiereArmado: true, observacion: 'Cliente espera' });
    req.flush({ id: 9 });
    http.expectOne(r => r.url === '/api/v1/comercial/motos').flush({ items: [{ ...moto, solicitudPropiaActiva: true }], pagina: 0, totalElementos: 1 });
    expect(page.aviso()).toContain('Solicitud #9');
    expect(page.seleccion()).toBeNull();
    http.verify();
  });
});

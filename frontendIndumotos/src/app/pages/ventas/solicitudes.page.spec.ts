import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { SolicitudVenta } from '../../core/ventas';
import { SolicitudesVentaPage } from './solicitudes.page';

const solicitud: SolicitudVenta = { id: 2, motocicletaId: 1, solicitante: 'sixto', responsable: null, tienda: 'Tienda Puruchuco',
  estado: 'PENDIENTE', requiereArmado: false, observacion: null, creadaEn: '2026-11-29T10:00:00Z', actualizadaEn: '2026-11-29T10:00:00Z',
  moto: { id: 1, marca: 'RONCO', modelo: 'CITY', color: 'GRIS', chasisVista: '**** 1234', ubicacion: 'Tienda Puruchuco',
    preparacion: 'SIN_CONFIRMAR', disponibilidad: 'DISPONIBLE', motivo: null, puedeSolicitar: true, solicitudPropiaActiva: true,
    solicitudesActivas: 1, actualizadoEn: null } };

function crear(usuario: string, permisos: string[]) {
  TestBed.configureTestingModule({ imports: [SolicitudesVentaPage], providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  TestBed.inject(AuthService).access.set({ usuarioId: 1, nombreUsuario: usuario, rolCodigo: 'X', permisos: permisos.map(codigo => ({ codigo, permitido: true })) });
  const fixture = TestBed.createComponent(SolicitudesVentaPage);
  const http = TestBed.inject(HttpTestingController);
  return { fixture, http, page: fixture.componentInstance };
}

describe('SolicitudesVentaPage', () => {
  it('el vendedor ve sus solicitudes y cancela una pendiente con motivo', () => {
    const { fixture, http, page } = crear('sixto', ['VENTA_SOLICITAR']);
    http.expectOne(r => r.url === '/api/v1/comercial/solicitudes' && r.params.get('vista') === 'mis').flush({ items: [solicitud], pagina: 0, totalElementos: 1 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('**** 1234');
    page.abrir(solicitud);
    http.expectOne('/api/v1/comercial/solicitudes/2').flush(solicitud);
    http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([{ estado: 'PENDIENTE', motivo: 'Enviada', actor: 'sixto', fecha: '2026-11-29T10:00:00Z' }]);
    expect(page.disponibles(solicitud)).toEqual(['CANCELAR']);
    page.elegirAccion('CANCELAR');
    page.confirmar();
    expect(page.errorModal()).toContain('motivo');
    page.motivo = 'El cliente desistió';
    page.confirmar();
    const req = http.expectOne('/api/v1/comercial/solicitudes/2/cancelacion');
    expect(req.request.body).toEqual({ motivo: 'El cliente desistió' });
    req.flush({ ...solicitud, estado: 'CANCELADA' });
    http.expectOne('/api/v1/comercial/solicitudes/2').flush({ ...solicitud, estado: 'CANCELADA' });
    http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
    http.expectOne(r => r.url === '/api/v1/comercial/solicitudes').flush({ items: [], pagina: 0, totalElementos: 0 });
    expect(page.aviso()).toContain('cancelada');
    http.verify();
  });

  it('Facturación trabaja desde la bandeja y valida los datos de la venta', () => {
    const { http, page } = crear('facturacion', ['VENTA_ATENDER', 'VENTAS_REGISTRAR']);
    http.expectOne(r => r.params.get('vista') === 'equipo').flush({ items: [solicitud], pagina: 0, totalElementos: 1 });
    expect(page.vista()).toBe('equipo');
    expect(page.disponibles(solicitud)).toEqual(['ATENDER', 'RECHAZAR']);
    const enAtencion = { ...solicitud, estado: 'EN_ATENCION' as const };
    expect(page.disponibles(enAtencion)).toEqual(['RECHAZAR', 'VENTA']);
    page.abrir(enAtencion);
    // Facturación abre la solicitud: queda registrada la lectura y se refresca la bandeja.
    const lectura = http.expectOne('/api/v1/comercial/solicitudes/2/vista');
    expect(lectura.request.method).toBe('POST');
    lectura.flush({ ...enAtencion, vistaPor: 'facturacion', vistaEn: '2026-11-29T10:05:00Z' });
    http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
    http.expectOne(r => r.url === '/api/v1/comercial/solicitudes').flush({ items: [enAtencion], pagina: 0, totalElementos: 1 });
    expect(page.detalle()?.vistaPor).toBe('facturacion');
    page.elegirAccion('VENTA');
    page.confirmar();
    expect(page.errorModal()).toContain('importe');
    page.venta = { tiendaId: null, referenciaPago: 'OP-1', comprobante: 'B001-1', importe: 9800 };
    page.confirmar();
    const req = http.expectOne('/api/v1/comercial/solicitudes/2/venta');
    expect(req.request.body).toEqual({ tiendaId: null, referenciaPago: 'OP-1', comprobante: 'B001-1', importe: 9800 });
    req.flush({ ...enAtencion, estado: 'VENDIDA' });
    http.expectOne('/api/v1/comercial/solicitudes/2').flush({ ...enAtencion, estado: 'VENDIDA' });
    http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
    http.expectOne(r => r.url === '/api/v1/comercial/solicitudes').flush({ items: [], pagina: 0, totalElementos: 0 });
    expect(page.nombreEvento('ARMADA')).toBe('Armada');
    expect(page.nombreEvento('EN_ATENCION')).toBe('En atención');
    http.verify();
  });
});

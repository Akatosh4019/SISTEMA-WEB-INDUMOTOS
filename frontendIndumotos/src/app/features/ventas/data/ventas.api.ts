import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EventoVenta, FiltrosMotos, MotoVenta, OpcionVenta, PaginaVentas, SolicitudVenta } from '../models/ventas.model';

/** Capa de datos de Ventas: única que habla con /api/v1/comercial. Las páginas no usan HttpClient. */
@Injectable({ providedIn: 'root' })
export class VentasApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/comercial';

  opciones() { return this.http.get<OpcionVenta[]>(`${this.base}/opciones`); }
  buscar(f: FiltrosMotos, pagina = 0) {
    return this.http.get<PaginaVentas<MotoVenta>>(`${this.base}/motos`, { params: new HttpParams({ fromObject: { ...f, pagina } }) });
  }
  crear(motocicletaId: number, requiereArmado: boolean, observacion: string) {
    return this.http.post<SolicitudVenta>(`${this.base}/solicitudes`, { motocicletaId, requiereArmado, observacion });
  }
  listar(vista: 'mis' | 'equipo', estado: string, pagina = 0) {
    return this.http.get<PaginaVentas<SolicitudVenta>>(`${this.base}/solicitudes`, { params: { vista, estado, pagina } });
  }
  detalle(id: number) { return this.http.get<SolicitudVenta>(`${this.base}/solicitudes/${id}`); }
  historial(id: number) { return this.http.get<EventoVenta[]>(`${this.base}/solicitudes/${id}/historial`); }
  cancelar(id: number, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/cancelacion`, { motivo }); }
  atender(id: number, accion: string, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/atencion`, { accion, motivo }); }
  preparar(id: number, estado: string, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/preparacion`, { estado, motivo }); }
  /** Tiendas activas (Administración elige en cuál registra la venta). */
  tiendas() { return this.http.get<{ id: number; nombre: string; tipo: string }[]>('/api/v1/ubicaciones'); }
  vender(id: number, datos: { tiendaId: number | null; referenciaPago: string; comprobante: string; importe: number }) {
    return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/venta`, datos);
  }
}

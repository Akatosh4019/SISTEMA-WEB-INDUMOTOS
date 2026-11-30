import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EventoVenta, FiltrosComercial, MotoComercial, OpcionComercial, PaginaComercial, SolicitudVenta } from '../models/comercial.model';
export { datosMoto, nombreEstado } from '../models/comercial.model';
export type { MotoComercial, PaginaComercial, SolicitudVenta, EventoVenta, OpcionComercial, FiltrosComercial } from '../models/comercial.model';

/**
 * Capa de datos de Ventas (Buscar motos y Solicitudes de venta): única que habla con /api/v1/comercial.
 * El Registro de ventas y Ensamblaje tienen su propio servicio. Las páginas no usan HttpClient.
 */
@Injectable({ providedIn: 'root' })
export class ComercialService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/comercial';

  /** Tiendas activas (Administración elige en cuál registra la venta). */
  tiendas() { return this.http.get<{ id: number; nombre: string; tipo: string }[]>('/api/v1/ubicaciones'); }

  // ---------- Buscar motos ----------
  opciones() { return this.http.get<OpcionComercial[]>(`${this.base}/opciones`); }
  ubicaciones() { return this.http.get<{ id: number; nombre: string }[]>(`${this.base}/ubicaciones`); }
  buscar(f: FiltrosComercial, pagina = 0) {
    const { ubicacionId, ...filtros } = f;
    const params = new HttpParams({ fromObject: { ...filtros, ...(ubicacionId ? { ubicacionId } : {}), pagina } });
    return this.http.get<PaginaComercial<MotoComercial>>(`${this.base}/motos`, { params });
  }
  moto(id: number) { return this.http.get<MotoComercial>(`${this.base}/motos/${id}`); }
  /** Foto de referencia del modelo y color (vacía si no hay). */
  foto(id: number) { return this.http.get(`${this.base}/motos/${id}/imagen`, { responseType: 'blob' }); }

  // ---------- Solicitudes de venta ----------
  crear(motocicletaId: number, requiereArmado: boolean, observacion: string) {
    return this.http.post<SolicitudVenta>(`${this.base}/solicitudes`, { motocicletaId, requiereArmado, observacion });
  }
  listar(vista: string, estado: string, pagina = 0) {
    return this.http.get<PaginaComercial<SolicitudVenta>>(`${this.base}/solicitudes`, { params: { vista, estado, pagina } });
  }
  detalle(id: number) { return this.http.get<SolicitudVenta>(`${this.base}/solicitudes/${id}`); }
  historial(id: number) { return this.http.get<EventoVenta[]>(`${this.base}/solicitudes/${id}/historial`); }
  /** Facturación abre la solicitud: la primera lectura la pasa a En atención. */
  vista(id: number) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/vista`, {}); }
  editar(id: number, datos: { requiereArmado: boolean; observacion: string; motivo: string; actualizadaEn: string }) {
    return this.http.put<SolicitudVenta>(`${this.base}/solicitudes/${id}`, datos);
  }
  /** {@code ruta}: 'cancelacion' (vendedor) o 'atencion' (Facturación). */
  cambiar(id: number, ruta: 'cancelacion' | 'atencion', datos: object) {
    return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/${ruta}`, datos);
  }
}

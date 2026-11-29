import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Tono } from './estados-moto';

/**
 * Ventas (Buscar motos y Solicitudes de venta). Contratos de /api/v1/comercial y nombres visibles de
 * estados: fuente única para las pantallas de Ventas, igual que core/estados-moto.ts para Inventario.
 * Nunca hay chasis completo, motor ni DUA: eso solo está en la ficha de Inventario.
 */
export interface MotoVenta {
  id: number; marca: string; modelo: string; color: string; chasisVista: string; ubicacion: string | null;
  preparacion: string; disponibilidad: string; motivo: string | null; puedeSolicitar: boolean;
  solicitudPropiaActiva: boolean; solicitudesActivas: number; actualizadoEn: string | null;
  /** Tiene un pedido de ensamblaje activo (Pedidos de ensamblaje). */
  armadoPendiente?: boolean;
}
export interface SolicitudVenta {
  id: number; motocicletaId: number; solicitante: string; responsable: string | null; tienda: string | null;
  estado: EstadoSolicitud; requiereArmado: boolean; observacion: string | null; creadaEn: string; actualizadaEn: string;
  /** Quién de Facturación abrió la solicitud y cuándo. */
  vistaPor?: string | null; vistaEn?: string | null;
  moto: MotoVenta;
}
export interface EventoVenta { estado: string; motivo: string; actor: string; fecha: string; }
export interface OpcionVenta { marca: string; modelo: string; color: string; }
export interface PaginaVentas<T> { items: T[]; pagina: number; totalElementos: number; }
export interface FiltrosMotos { marca: string; modelo: string; color: string; chasis: string; }

export type EstadoSolicitud = 'PENDIENTE' | 'EN_ATENCION' | 'CANCELACION_SOLICITADA' | 'CANCELADA' | 'RECHAZADA' | 'VENDIDA';

export const TAMANO_PAGINA = 10;

export const ESTADOS_SOLICITUD: Record<EstadoSolicitud, { nombre: string; tono: Tono }> = {
  PENDIENTE: { nombre: 'Pendiente', tono: 'warning' },
  EN_ATENCION: { nombre: 'En atención', tono: 'info' },
  CANCELACION_SOLICITADA: { nombre: 'Cancelación pedida', tono: 'warning' },
  CANCELADA: { nombre: 'Cancelada', tono: 'neutral' },
  RECHAZADA: { nombre: 'Rechazada', tono: 'danger' },
  VENDIDA: { nombre: 'Vendida', tono: 'success' }
};

export const ACTIVOS: EstadoSolicitud[] = ['PENDIENTE', 'EN_ATENCION', 'CANCELACION_SOLICITADA'];

export const PREPARACION: { valor: string; nombre: string }[] = [
  { valor: 'EN_CAJA', nombre: 'En caja' }, { valor: 'EN_ESPERA', nombre: 'En espera' },
  { valor: 'EN_ENSAMBLAJE', nombre: 'En ensamblaje' }, { valor: 'ARMADA', nombre: 'Armada' }
];

export function nombreEstadoSolicitud(estado: string): string { return ESTADOS_SOLICITUD[estado as EstadoSolicitud]?.nombre ?? estado; }
export function tonoEstadoSolicitud(estado: string): Tono { return ESTADOS_SOLICITUD[estado as EstadoSolicitud]?.tono ?? 'neutral'; }
export function nombrePreparacion(valor: string): string {
  return PREPARACION.find(p => p.valor === valor)?.nombre ?? (valor === 'SIN_CONFIRMAR' ? 'Sin confirmar' : valor);
}
export function esActiva(estado: string): boolean { return ACTIVOS.includes(estado as EstadoSolicitud); }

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
  /** Datos de una moto (al iniciar la venta o el ensamblaje desde su detalle). */
  moto(id: number) { return this.http.get<MotoVenta>(`${this.base}/motos/${id}`); }
  /** Facturación abre la solicitud: registra la lectura y, si estaba pendiente, la pasa a "En atención". */
  vista(id: number) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/vista`, {}); }
  historial(id: number) { return this.http.get<EventoVenta[]>(`${this.base}/solicitudes/${id}/historial`); }
  cancelar(id: number, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/cancelacion`, { motivo }); }
  atender(id: number, accion: string, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/atencion`, { accion, motivo }); }
  preparar(id: number, estado: string, motivo: string) { return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/preparacion`, { estado, motivo }); }
  vender(id: number, datos: { tiendaId: number | null; referenciaPago: string; comprobante: string; importe: number }) {
    return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/venta`, datos);
  }
}

/** Páginas a mostrar en el paginador (hasta 5 alrededor de la actual). */
export function paginasVisibles(total: number, actual: number): number[] {
  const inicio = Math.max(0, Math.min(actual - 2, total - 5));
  return Array.from({ length: Math.max(0, Math.min(5, total - inicio)) }, (_, i) => inicio + i);
}

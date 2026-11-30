import { Tono } from '../../../core/models/estados-moto.model';

/**
 * Capa de modelos de Ventas: contratos de /api/v1/comercial y nombres visibles de los estados.
 * Fuente única para las pantallas de Ventas, igual que core/models/estados-moto.model.ts para Inventario.
 * Nunca hay chasis completo, motor ni DUA: eso solo está en la ficha de Inventario.
 */
export interface MotoVenta {
  id: number; marca: string; modelo: string; color: string; chasisVista: string; ubicacion: string | null;
  preparacion: string; disponibilidad: string; motivo: string | null; puedeSolicitar: boolean;
  solicitudPropiaActiva: boolean; solicitudesActivas: number; actualizadoEn: string | null;
}
export interface SolicitudVenta {
  id: number; motocicletaId: number; solicitante: string; responsable: string | null; tienda: string | null;
  estado: EstadoSolicitud; requiereArmado: boolean; observacion: string | null; creadaEn: string; actualizadaEn: string;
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

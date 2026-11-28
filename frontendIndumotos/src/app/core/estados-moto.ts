/** Tono visual de un badge (`im-badge--<tono>`). */
export type Tono = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export interface EstadoVisible { label: string; tone: Tono; }

/** Estados de disponibilidad que deriva el backend (HU-22). Fuente única para toda la web. */
const ESTADOS_MOTO: Record<string, EstadoVisible> = {
  DISPONIBLE: { label: 'Disponible', tone: 'success' },
  ASIGNADA: { label: 'Asignada', tone: 'info' },
  EN_TRANSITO: { label: 'En tránsito', tone: 'info' },
  EN_REVISION: { label: 'En revisión', tone: 'warning' },
  SIN_UBICACION: { label: 'Sin ubicación', tone: 'warning' },
  BLOQUEADA: { label: 'Bloqueada', tone: 'danger' },
  HABILITADA: { label: 'Habilitada', tone: 'success' },
  VENDIDA: { label: 'Vendida', tone: 'neutral' }
};

export function estadoMoto(codigo: string | null | undefined): EstadoVisible {
  if (!codigo) return { label: 'Sin dato', tone: 'neutral' };
  return ESTADOS_MOTO[codigo] ?? { label: codigo.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase()), tone: 'neutral' };
}

/** Campos de la ficha que se pueden reportar como diferencia. */
export const CAMPOS_FICHA = [
  { id: 'marca', nombre: 'Marca' },
  { id: 'modelo', nombre: 'Modelo' },
  { id: 'color', nombre: 'Color' },
  { id: 'chasisCompleto', nombre: 'Chasis completo' },
  { id: 'numeroMotor', nombre: 'Número de motor' },
  { id: 'dua', nombre: 'DUA' },
  { id: 'itemDua', nombre: 'Ítem DUA' }
] as const;

export function nombreCampo(id: string): string {
  return CAMPOS_FICHA.find(c => c.id === id)?.nombre ?? id;
}

/** Capa de modelos de solicitudes: contratos que intercambia con la API. */
export interface Linea { id?: number; marca: string; modelo: string; color: string; cantidad: number }
export interface OpcionMotocicleta { marca: string; modelo: string; color: string }
export interface Solicitud { id: number; estado: string; solicitante: string; destinoId: number; destinoNombre: string;
  creadaEn?: string; observacion?: string | null; lineas: Linea[] }
export interface Evento { id: number; estado: string; fecha: string; registrador: string; motivo: string | null }
export interface Edicion { id: number; editor: string; fecha: string; destinoAnterior: string;
  observacionAnterior: string | null; lineasAnteriores: string }
export interface Sede { id: number; codigo: string; nombre: string; tipo: string }

export interface EnvioReposicion {
  id: number;
  enviadaEn: string | null;
  coordinador: string | null;
}

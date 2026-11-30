/** Capa de modelos de seguimiento: contratos que intercambia con la API. */
export interface Linea { id: number; marca: string; modelo: string; color: string; cantidad: number }
export interface Solicitud { id: number; estado: string; lineas: Linea[]; solicitante: string; destinoNombre?: string; enviadaAlmacenEn?: string | null }
export interface Evento { id: number; estado: string; fecha: string; registrador: string; motivo: string | null }
export interface Unidad { asociacionId: number; chasis: string }
export interface Candidata { motocicletaId: number; chasis: string; modelo: string; color: string }
export interface Envio { motocicletaId: number; chasis: string; origen: string; destino: string;
  estado: string; despachadoEn: string; recibidoEn: string | null }
export interface Moto { id: number; marca: string; modelo: string; color: string; chasisVista: string }
export interface Sede { id: number; nombre: string; tipo: string }
export interface PasoRecorrido { tipo: string; titulo: string; detalle: string | null; origen: string | null;
  destino: string | null; responsable: string; fecha: string }
export interface Recorrido { moto: { id: number; marca: string; modelo: string; color: string; chasis: string };
  ubicacionActual: string | null; enCamino: { origen: string; destino: string; desde: string } | null;
  vendida: boolean; eventos: PasoRecorrido[] }
export type Motivo = { accion: 'RECHAZADA' | 'ANULAR' | 'RETIRAR'; titulo: string; linea?: number; asociacion?: number };

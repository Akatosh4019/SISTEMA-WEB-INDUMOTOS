import { Motorizacion } from './catalogo.model';

/** Capa de modelos de modelos: contratos que intercambia con la API. */
export interface Combinacion { marca: string; modelo: string; color: string; }
/** Combinación tal como la ve Administración: incluye las deshabilitadas. */
export interface CombinacionEstado extends Combinacion { id: number; activo: boolean; }
export type Rapido = 'todas' | Motorizacion | 'pendientes';

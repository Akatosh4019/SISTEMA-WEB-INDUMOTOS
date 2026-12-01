/** Capa de modelos de inventario: contratos que intercambia con la API. */
/** Fila de la tabla. Los campos opcionales dependen del endpoint y de la versión del backend. */
export interface FilaMoto {
  id: number;
  marca: string;
  modelo: string;
  color: string;
  chasis: string;
  llegadaId?: number | null;
  numeroGuia?: string | null;
  ubicacion?: string | null;
  estado?: string | null;
  puedeOfrecerse?: boolean;
}
export interface PaginaMotos {
  items: FilaMoto[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}
export interface ResumenApi {
  id: number;
  marca: string;
  modelo: string;
  color: string;
  chasisVista: string;
  llegadaId?: number | null;
  numeroGuia?: string | null;
  ubicacion?: string | null;
  estado?: string | null;
  puedeOfrecerse?: boolean;
}
export interface PaginaApi {
  items: ResumenApi[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}
export interface UnidadApi {
  id: number;
  chasis: string;
  marca: string;
  modelo: string;
  color: string;
  ubicacion: string | null;
  estado: string;
  puedeOfrecerse: boolean;
}
export interface Sede {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
}
export interface Opcion {
  marca: string;
  modelo: string;
  color: string;
}
export type Vista = 'motos' | 'registro' | 'diferencias';
export type Filtros = { chasis: string; marca: string; modelo: string; color: string };

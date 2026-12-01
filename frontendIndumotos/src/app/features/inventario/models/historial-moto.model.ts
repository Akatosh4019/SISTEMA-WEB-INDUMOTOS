/** Capa de modelos de historial-moto: contratos que intercambia con la API. */
export interface Evento {
  clave: string;
  fecha: string;
  tipo: string;
  descripcion: string;
  registradoPor: string;
  origen: string | null;
  destino: string | null;
  solicitudId: number | null;
}
export interface Historial {
  motocicleta: { id: number; chasisCompleto: string; marca: string; modelo: string; color: string };
  items: Evento[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
  fuentesDisponibles: string[];
}

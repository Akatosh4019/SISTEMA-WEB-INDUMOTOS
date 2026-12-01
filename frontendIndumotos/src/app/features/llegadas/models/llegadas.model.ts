/** Capa de modelos de llegadas: contratos que intercambia con la API. */
export interface Llegada {
  id: number;
  numeroGuia: string;
  fechaLlegada: string;
  receptorUsuario: string;
  cantidadDeclarada: number;
  cantidadRecibida: number;
  observacion: string | null;
  estadoRegistro: 'PENDIENTE' | 'CONFIRMADA';
}
export interface FichaVinculada {
  id: number;
  llegadaId: number;
  marca: string;
  modelo: string;
  color: string;
  chasisCompleto: string;
}
export interface DetalleLlegada {
  llegada: Llegada;
  fichas: FichaVinculada[];
  cantidadFichas: number;
  diferenciaInformativa: number;
  confirmadoPor: string | null;
  confirmadoEn: string | null;
}
export interface PaginaLlegadas {
  items: Llegada[];
  pagina: number;
  tamano: number;
  totalElementos: number;
  totalPaginas: number;
}
export interface GuiaImagen {
  id: number;
  orden: number;
  nombreArchivo: string;
  tipoMime: string;
  tamano: number;
}
export interface FotoVisible extends GuiaImagen {
  url: string;
}
export interface GuiaPapelera {
  id: number;
  numeroGuia: string;
  eliminadoEn: string;
  eliminadoPor: string | null;
  motivo: string;
  venceEn: string;
}
export interface EventoGuia {
  accion: string;
  usuario: string | null;
  ocurridoEn: string;
  motivo: string | null;
}
export interface RetiroHistorico {
  llegadaId: number;
  numeroGuia: string;
  usuario: string | null;
  ocurridoEn: string;
  motivo: string;
}

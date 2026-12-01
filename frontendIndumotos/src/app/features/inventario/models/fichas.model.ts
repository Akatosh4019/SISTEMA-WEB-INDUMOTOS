/** Capa de modelos de fichas: contratos que intercambia con la API. */
export interface Ficha {
  id: number;
  llegadaId: number;
  marca: string;
  modelo: string;
  color: string;
  chasisCompleto: string;
  numeroMotor: string;
  dua: string;
  itemDua: string;
  creadorUsuario: string;
  creadoEn: string;
}
export interface LlegadaOpcion {
  id: number;
  numeroGuia: string;
  fechaLlegada: string;
  receptorUsuario: string;
  cantidadDeclarada: number;
  cantidadRecibida: number;
}
export interface PaginaLlegadas {
  items: LlegadaOpcion[];
  pagina: number;
  totalPaginas: number;
  totalElementos: number;
}
export interface DetalleLlegada {
  llegada: LlegadaOpcion;
  fichas: Ficha[];
  cantidadFichas: number;
  diferenciaInformativa: number;
}
export interface OpcionMotocicleta {
  marca: string;
  modelo: string;
  color: string;
}
export interface BorradorMoto {
  marca: string;
  modelo: string;
  color: string;
  chasisCompleto: string;
  numeroMotor: string;
  dua: string;
  itemDua: string;
  guardada: boolean;
  error: string;
  fieldErrors: Record<string, string>;
  existingId?: number;
  sugerida?: boolean;
}
export interface SugerenciaOcr {
  marca: string;
  modelo: string;
  color: string;
  chasisCompleto: string;
  numeroMotor: string;
  dua: string;
  itemDua: string;
  pagina: number;
}
export interface ResultadoOcr {
  fotosAnalizadas: number;
  sugerencias: SugerenciaOcr[];
}
export interface FotoGuia {
  id: number;
  orden: number;
  nombreArchivo: string;
  url: string;
}
export interface EstadoRegistro {
  version?: string;
  terminado: boolean;
  recibidas: number;
  registradas: number;
  borradores: (BorradorMoto & { posicion: number })[];
}
export interface Sede {
  id: number;
  codigo: string;
  nombre: string;
  tipo: string;
}

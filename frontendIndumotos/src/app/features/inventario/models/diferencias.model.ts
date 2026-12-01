/** Capa de modelos de diferencias: contratos que intercambia con la API. */
export interface CasoDiferencia {
  id: number;
  motocicletaId: number;
  chasis: string;
  campo: string;
  valorObservado: string;
  descripcion: string;
  estado: 'PENDIENTE' | 'RESUELTA' | string;
  reportante: string;
  reportadaEn: string;
  valorAnterior: string | null;
  valorCorregido: string | null;
  fuente: string | null;
  resolucion: string | null;
  resolutor: string | null;
  resueltaEn: string | null;
}
export interface Pagina {
  items: CasoDiferencia[];
  pagina: number;
  totalElementos: number;
}

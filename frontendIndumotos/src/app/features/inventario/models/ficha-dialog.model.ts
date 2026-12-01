/** Capa de modelos de ficha-dialog: contratos que intercambia con la API. */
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
export interface Guia {
  id: number;
  numeroGuia: string;
  fechaLlegada?: string;
}
export interface Unidad {
  id: number;
  chasis: string;
  marca: string;
  modelo: string;
  color: string;
  ubicacion: string | null;
  estado: string;
  motivo: string;
  actualizadoEn: string | null;
  registradoPor: string | null;
  puedeOfrecerse: boolean;
}
export interface Evento {
  estado: string;
  motivo: string;
  registrador: string;
  fecha: string;
}
export interface Opcion {
  marca: string;
  modelo: string;
  color: string;
}
export type Accion = 'editar' | 'estado' | 'reportar' | null;

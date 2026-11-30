/** Capa de modelos de ficha-dialog: contratos que intercambia con la API. */
export interface Ficha { id: number; llegadaId: number; marca: string; modelo: string; color: string;
  chasisCompleto: string; numeroMotor: string; dua: string; itemDua: string; creadorUsuario: string; creadoEn: string }
export interface Guia { id: number; numeroGuia: string; fechaLlegada?: string }
export interface Unidad { id: number; chasis: string; marca: string; modelo: string; color: string; ubicacion: string | null;
  estado: string; motivo: string; actualizadoEn: string | null; registradoPor: string | null; puedeOfrecerse: boolean }
export interface Evento { estado: string; motivo: string; registrador: string; fecha: string }
export interface Opcion { marca: string; modelo: string; color: string }
/** Características de la unidad (ficha ampliada), compartidas con el aplicativo móvil. */
export interface FichaAmpliada { anio: number | null; cilindrada: number | null; transmision: string | null;
  combustible: string | null; descripcion: string | null; version: number }
/** Lo que la ficha técnica del modelo (Catálogo) ya define; null si no lo define. */
export interface CatalogoModelo { motorizacion: 'COMBUSTION' | 'ELECTRICA' | null; cilindrada: number | null;
  transmision: string | null; transmisionTipo: string | null }
export interface Caracteristicas { datos: FichaAmpliada; catalogo: CatalogoModelo; actualizadoPor: string | null;
  actualizadoEn: string | null; aviso: string | null }
export interface CambioCaracteristicas { datos: FichaAmpliada; actor: string; fecha: string }
export const TRANSMISIONES = ['Manual', 'Automática', 'Semiautomática'];
export const COMBUSTIBLES = ['Gasolina', 'Eléctrica', 'Híbrida'];
export type Accion = 'editar' | 'caracteristicas' | 'estado' | 'reportar' | null;

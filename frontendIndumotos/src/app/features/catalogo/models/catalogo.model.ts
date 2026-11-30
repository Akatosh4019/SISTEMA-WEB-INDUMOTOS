import {
  LucideBattery, LucideBike, LucideCog, LucideFlag, LucideFuel, LucideGauge, LucideIcon, LucideMountain,
  LucidePackage, LucideRoute, LucideSparkles, LucideTruck, LucideWrench, LucideZap
} from '@lucide/angular';

/** Contratos de la API de catálogo (V40). Fuente única para Administración, Catálogo y Vitrina. */
export type Motorizacion = 'COMBUSTION' | 'ELECTRICA';

export interface ModeloResumen {
  id: number; marca: string; modelo: string; descripcion: string; activo: boolean; tieneImagen: boolean;
  colores: string[]; motorizacion?: Motorizacion | null; idTipo?: number | null; tipoNombre?: string | null;
  destacado?: boolean; fotos?: number;
}

export interface FichaTecnica {
  motorizacion: Motorizacion | null; idTipo: number | null;
  cilindradaCc: number | null; rendimientoKmGal: number | null; potenciaHp: number | null;
  potenciaW: number | null; autonomiaKm: number | null; bateria: string | null; tiempoCargaH: number | null;
  transmision: string | null; frenoDelantero: string | null; frenoTrasero: string | null; garantia: string | null;
  destacado: boolean; orden: number;
}

export interface ColorModelo { id: number; nombre: string; colorHex: string | null; activo: boolean; }
export interface FotoModelo { id: number; color: string | null; orden: number; mime: string; tamano: number; subidoEn: string; }

export interface ModeloDetalle {
  id: number; marca: string; modelo: string; descripcion: string; activo: boolean; tienePortada: boolean;
  tipoNombre: string | null; ficha: FichaTecnica; colores: ColorModelo[]; fotos: FotoModelo[];
}

export interface TipoMoto { id: number; nombre: string; icono: string; orden: number; activo: boolean; modelos: number; }

export const MAX_FOTOS = 6;

export const MOTORIZACIONES: { value: Motorizacion; label: string; icon: LucideIcon }[] = [
  { value: 'COMBUSTION', label: 'Combustión', icon: LucideFuel },
  { value: 'ELECTRICA', label: 'Eléctrica', icon: LucideZap }
];

export function nombreMotorizacion(m: Motorizacion | null | undefined): string {
  return MOTORIZACIONES.find(x => x.value === m)?.label ?? 'Sin definir';
}

/** Íconos permitidos para los tipos de moto (el backend guarda el nombre). */
export const ICONOS_TIPO: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'bike', label: 'Moto', icon: LucideBike },
  { id: 'mountain', label: 'Todo terreno', icon: LucideMountain },
  { id: 'gauge', label: 'Deportiva', icon: LucideGauge },
  { id: 'cog', label: 'Mecánica', icon: LucideCog },
  { id: 'truck', label: 'Carga', icon: LucideTruck },
  { id: 'zap', label: 'Eléctrica', icon: LucideZap },
  { id: 'battery', label: 'Batería', icon: LucideBattery },
  { id: 'route', label: 'Ruta', icon: LucideRoute },
  { id: 'flag', label: 'Competencia', icon: LucideFlag },
  { id: 'wrench', label: 'Trabajo', icon: LucideWrench },
  { id: 'package', label: 'Reparto', icon: LucidePackage },
  { id: 'sparkles', label: 'Novedad', icon: LucideSparkles }
];

export function iconoTipo(id: string | null | undefined): LucideIcon {
  return ICONOS_TIPO.find(i => i.id === id)?.icon ?? LucideBike;
}

export function fichaVacia(): FichaTecnica {
  return { motorizacion: null, idTipo: null, cilindradaCc: null, rendimientoKmGal: null, potenciaHp: null,
    potenciaW: null, autonomiaKm: null, bateria: null, tiempoCargaH: null, transmision: null,
    frenoDelantero: null, frenoTrasero: null, garantia: null, destacado: false, orden: 0 };
}

/** Una ficha está completa cuando tiene motorización, tipo y su dato principal (cilindrada o autonomía). */
export function fichaCompleta(m: Pick<ModeloResumen, 'motorizacion' | 'idTipo'>): boolean {
  return !!m.motorizacion && !!m.idTipo;
}

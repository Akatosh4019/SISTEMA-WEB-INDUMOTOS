import { LucideBike, LucideChartColumn, LucideClipboardList, LucideIcon, LucidePackage, LucideSettings2, LucideStore, LucideUserCog } from '@lucide/angular';

/** Áreas en las que se agrupan los permisos en la pantalla de Roles y permisos (solo presentación). */
export interface AreaPermisos { id: string; nombre: string; icon: LucideIcon; prefijos: string[]; }

export const AREAS_PERMISOS: AreaPermisos[] = [
  { id: 'inventario', nombre: 'Inventario y llegadas', icon: LucidePackage,
    prefijos: ['INVENTARIO_', 'FICHAS_', 'DISPONIBILIDAD_', 'DIFERENCIAS_', 'LLEGADAS_'] },
  { id: 'catalogo', nombre: 'Catálogo', icon: LucideBike, prefijos: ['CATALOGO_'] },
  { id: 'distribucion', nombre: 'Distribución', icon: LucideClipboardList,
    prefijos: ['SOLICITUDES_', 'UNIDADES_', 'RECEPCIONES_', 'TRASLADOS_', 'UBICACIONES_'] },
  { id: 'tiendas', nombre: 'Tiendas y ventas', icon: LucideStore, prefijos: ['VENTAS_', 'VENTA_', 'COMERCIAL_', 'PREPARACION_', 'TIENDA_', 'COMPANIA_'] },
  { id: 'administracion', nombre: 'Administración', icon: LucideUserCog, prefijos: ['USUARIOS_', 'PERMISOS_'] },
  { id: 'analisis', nombre: 'Análisis', icon: LucideChartColumn, prefijos: ['REPORTES_'] }
];

const OTROS: AreaPermisos = { id: 'otros', nombre: 'Otros', icon: LucideSettings2, prefijos: [] };

export function areaDe(codigo: string): AreaPermisos {
  return AREAS_PERMISOS.find(a => a.prefijos.some(p => codigo.startsWith(p))) ?? OTROS;
}

/** Agrupa elementos con código de permiso respetando el orden de las áreas. */
export function agruparPorArea<T extends { codigo: string }>(items: T[]): { area: AreaPermisos; items: T[] }[] {
  const grupos = new Map<string, { area: AreaPermisos; items: T[] }>();
  for (const item of items) {
    const area = areaDe(item.codigo);
    if (!grupos.has(area.id)) grupos.set(area.id, { area, items: [] });
    grupos.get(area.id)!.items.push(item);
  }
  const orden = [...AREAS_PERMISOS, OTROS].map(a => a.id);
  return [...grupos.values()].sort((a, b) => orden.indexOf(a.area.id) - orden.indexOf(b.area.id));
}

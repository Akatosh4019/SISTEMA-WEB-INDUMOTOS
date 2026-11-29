/** Nombres visibles de los roles del sistema. Fuente única para todo el frontend. */
const ROLE_NAMES: Record<string, string> = {
  ADMIN: 'Administrador',
  ALMACEN: 'Almacén',
  INVENTARIOS: 'Inventarios',
  COMERCIAL: 'Comercial',
  FACTURACION: 'Facturación',
  ENSAMBLAJE: 'Ensamblaje',
  VITRINA: 'Vitrina'
};

export function roleName(code: string | null | undefined, fallback = 'Usuario'): string {
  if (!code) return fallback;
  return ROLE_NAMES[code] ?? code.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
}

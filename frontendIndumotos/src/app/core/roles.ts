/** Nombres visibles de los roles del sistema. Fuente única para todo el frontend. */
const ROLE_NAMES: Record<string, string> = {
  ADMIN: 'Administrador',
  ALMACEN: 'Almacén',
  INVENTARIOS: 'Inventarios',
  COMERCIAL: 'Comercial',
  FACTURACION: 'Facturación',
  ENSAMBLAJE: 'Ensamblaje'
};

export function roleName(code: string | null | undefined, fallback = 'Usuario'): string {
  if (!code) return fallback;
  return ROLE_NAMES[code] ?? code.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
}

/** Lista de roles para selectores (mismo orden que en la base de datos). */
export const ROLES: { codigo: string; nombre: string }[] = Object.entries(ROLE_NAMES)
  .map(([codigo, nombre]) => ({ codigo, nombre }));

/** Alias en español usado por trabajadores, permisos y reportes. */
export function nombreRol(codigo: string | null | undefined, porDefecto = 'Usuario'): string {
  return roleName(codigo, porDefecto);
}

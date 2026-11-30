/** Capa de modelos de permisos: contratos que intercambia con la API. */
export interface Rol { id: number; codigo: string; nombre: string; descripcion: string | null; estado: string; trabajadores: number; permisos: number; base: boolean; }
/** {@code bloqueo}: motivo (del backend) por el que la casilla no se puede cambiar en este rol. */
export interface Permiso { codigo: string; nombre: string; descripcion: string | null; asignado: boolean; bloqueo: string | null; }
/** {@code rolFijo}: motivo (del backend) por el que los permisos del rol son de solo lectura. */
export interface Detalle { rol: Rol; rolFijo: string | null; permisos: Permiso[]; }

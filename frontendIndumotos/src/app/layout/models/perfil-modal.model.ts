/** Capa de modelos de perfil-modal: contratos que intercambia con la API. */
export interface Perfil {
  nombreCompleto: string;
  nombreUsuario: string;
  rolCodigo: string;
  rolNombre: string;
  estado: string;
  tiendaNombre: string | null;
  documento: string | null;
  telefono: string | null;
  correo?: string | null;
  debeCambiarClave?: boolean;
  /** Último cambio o restablecimiento de la contraseña (null si nunca cambió). */
  claveActualizadaEn?: string | null;
  /** Vencimiento de la contraseña temporal pendiente de cambio. */
  claveTemporalVence?: string | null;
  creadoEn: string;
  actualizadoEn: string;
}
export type Modo = 'ver' | 'datos' | 'clave';
export type Campo = 'nombreCompleto' | 'documento' | 'telefono' | 'correo' | 'nombreUsuario';
export type FormDatos = { nombreCompleto: string; tipoDocumento: string; documento: string; telefono: string; correo: string; nombreUsuario: string };
/** Datos del trabajador que guarda la API de Trabajadores (incluye tipo de documento y correo). */
export interface DatosTrabajador { nombreCompleto: string; nombreUsuario: string; tipoDocumento: string | null; documento: string | null;
  telefono: string | null; correo: string | null; }

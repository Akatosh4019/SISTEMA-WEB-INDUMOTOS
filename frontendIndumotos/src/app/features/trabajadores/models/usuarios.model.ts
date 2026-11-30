/** Capa de modelos de usuarios: contratos que intercambia con la API. */
export interface UsuarioCreado { id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; }
/** Rol activo de Roles y permisos que se puede asignar a una cuenta nueva (GET /api/v1/usuarios/roles). */
export interface RolAsignable { codigo: string; nombre: string; descripcion: string | null; requiereTienda: boolean; minimoSedes?: number; maximoSedes?: number;
  /** Tipos de sede permitidos y si ve todas las sedes (PoliticaSedes en el backend). */
  tiposSede?: string[]; alcanceGlobal?: boolean; }
/** Ubicación de la empresa (almacén, tienda, taller o despacho). */
export interface Tienda { id: number; nombre: string; tipo: string; activo?: boolean; }
/** Sede asignada a un trabajador (GET/PUT /api/v1/usuarios/{id}/sedes). */
export interface SedeAsignada { id: number; codigo: string; nombre: string; tipo: string; principal: boolean; }
/** Un cambio de contraseña registrado en la bitácora (nunca la contraseña). */
export interface EventoClave { fecha: string; actor: string | null; origen: 'ADMINISTRACION' | 'PERFIL' | 'RECUPERACION'; }
export interface DatosTrabajador {
  nombreCompleto: string; nombreUsuario: string; tipoDocumento: string | null; documento: string | null;
  telefono: string | null; correo: string | null; creadoPor: string | null; debeCambiarClave: boolean;
  /** Vencimiento de la contraseña inicial o temporal que aún no se reemplaza. */
  claveTemporalVence?: string | null;
}
export interface Cuenta {
  id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; estado: string;
  tiendaNombre?: string | null; documento?: string | null; sedePrincipal?: string | null; sedes?: number;
  /** Motivo por el que su sede no cumple la regla del rol (cuentas anteriores a la regla). */
  revisarSedes?: string | null;
}
export interface PaginaCuentas { items: Cuenta[]; pagina: number; tamano: number; totalElementos: number; }
export interface EventoEstado { estadoAnterior: string; estadoNuevo: string; motivo: string; actor: string; fecha: string; }
export interface Excepcion { codigo: string; porRol: boolean; excepcion: string; permitido: boolean; }
export interface DetalleCuenta {
  id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; rolNombre: string; estado: string;
  tiendaNombre: string | null; creadoEn: string; actualizadoEn: string; permisosEfectivos: string[];
  excepciones: Excepcion[]; ultimoCambioEstado: EventoEstado | null;
}
/** Trabajador que pidió recuperar su acceso (GET /api/v1/solicitudes-acceso). */
export interface SolicitudAcceso { id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string;
  solicitadaEn: string; }
/** Resultado de aprobar: código enviado al correo o contraseña temporal para entregar en persona. */
export interface Aprobacion { claveTemporal: string; }
/** Respuesta de /api/v1/consulta-dni: nombres de RENIEC y un usuario libre sugerido. */
export interface PersonaDni { dni: string; nombres: string; apellidoPaterno: string; apellidoMaterno: string;
  nombreCompleto: string; usuarioSugerido: string; yaRegistrado: boolean; }
export type TipoDocumento = 'DNI' | 'CE' | 'PASAPORTE' | 'OTRO';
export type Pestana = 'datos' | 'accesos' | 'seguridad';
export type FiltroEstado = '' | 'ACTIVO' | 'INACTIVO';

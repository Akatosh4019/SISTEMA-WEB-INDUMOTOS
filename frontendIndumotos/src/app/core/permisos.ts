/** Nombres visibles de los permisos (los mismos de la tabla permiso). El código se muestra como detalle. */
const PERMISO_NOMBRES: Record<string, string> = {
  CATALOGO_GESTIONAR: 'Gestionar catálogo de motocicletas',
  COMPANIA_CONSULTAR: 'Consultar compañía',
  DIFERENCIAS_CONSULTAR: 'Consultar diferencias',
  DIFERENCIAS_REPORTAR: 'Reportar diferencia',
  DIFERENCIAS_RESOLVER: 'Resolver diferencia',
  DISPONIBILIDAD_CAMBIAR: 'Cambiar disponibilidad',
  DISPONIBILIDAD_CONSULTAR: 'Consultar disponibilidad',
  FICHAS_EDITAR: 'Editar fichas',
  FICHAS_REGISTRAR: 'Registrar fichas',
  INVENTARIO_CONSULTAR: 'Consultar inventario',
  LLEGADAS_REGISTRAR: 'Registrar llegadas',
  PERMISOS_ASIGNAR: 'Administrar accesos',
  RECEPCIONES_CONFIRMAR: 'Confirmar recepción de motocicletas',
  REPORTES_CONSULTAR: 'Consultar reportes',
  SOLICITUDES_ANULAR: 'Anular solicitudes',
  SOLICITUDES_AVANZAR: 'Actualizar solicitudes',
  SOLICITUDES_CONSULTAR: 'Consultar solicitudes',
  SOLICITUDES_CREAR: 'Crear solicitudes',
  TIENDA_CONSULTAR: 'Consultar tienda',
  TRASLADOS_REGISTRAR: 'Registrar traslados',
  UBICACIONES_CONSULTAR: 'Consultar ubicaciones',
  UBICACIONES_REGISTRAR: 'Registrar ubicación',
  UNIDADES_ASIGNAR: 'Asociar motocicletas',
  USUARIOS_CONSULTAR: 'Consultar cuentas',
  USUARIOS_CREAR: 'Crear cuentas',
  USUARIOS_DESACTIVAR: 'Desactivar o reactivar cuentas',
  VENTAS_REGISTRAR: 'Registrar venta'
};

export function nombrePermiso(codigo: string): string {
  return PERMISO_NOMBRES[codigo] ?? codigo.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
}

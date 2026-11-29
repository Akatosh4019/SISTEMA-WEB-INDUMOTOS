/**
 * Reglas del perfil según el rol. Solo deciden qué datos se muestran y cuáles puede editar
 * la propia persona; la API valida siempre los permisos reales.
 */
export interface PerfilDeRol {
  /** Cuenta compartida de pantalla (Vitrina): sin datos personales. */
  compartida: boolean;
  /** Administración edita todos sus datos; los demás roles solo su teléfono y contraseña. */
  editaTodo: boolean;
  /** Dónde trabaja la persona (sedes o tienda). Null en roles de área, donde el área es el mismo rol. */
  alcance: { etiqueta: string; valor: string; aviso?: string } | null;
}

/** Roles que trabajan en una tienda concreta (usuario_tienda). */
export const ROLES_DE_TIENDA = ['COMERCIAL', 'FACTURACION', 'VITRINA'];

export function perfilDeRol(rolCodigo: string | null | undefined, tiendaNombre: string | null): PerfilDeRol {
  const codigo = rolCodigo ?? '';
  if (codigo === 'ADMIN')
    return { compartida: false, editaTodo: true, alcance: { etiqueta: 'Alcance', valor: 'Todas las sedes' } };
  if (ROLES_DE_TIENDA.includes(codigo))
    return { compartida: codigo === 'VITRINA', editaTodo: false, alcance: tiendaNombre
      ? { etiqueta: 'Tienda', valor: tiendaNombre }
      : { etiqueta: 'Tienda', valor: 'Sin tienda asignada', aviso: 'Tu trabajo depende de una tienda. Solicita a Administración que te asigne una.' } };
  return { compartida: false, editaTodo: false, alcance: null };
}

/** Iniciales a partir del nombre completo (no del usuario, que puede cambiar). */
export function iniciales(nombre: string | null | undefined, respaldo = ''): string {
  const palabras = (nombre ?? '').trim().split(/\s+/).filter(Boolean);
  const letras = palabras.length >= 2 ? palabras[0][0] + palabras[1][0] : (palabras[0] ?? respaldo).slice(0, 2);
  return letras.toUpperCase() || 'IM';
}

/** Muestra solo los últimos 4 caracteres del documento. */
export function documentoEnmascarado(documento: string | null | undefined): string | null {
  if (!documento) return null;
  const valor = documento.trim();
  return valor.length <= 4 ? valor : '•'.repeat(4) + valor.slice(-4);
}

/** Celular peruano: 9 dígitos que empiezan con 9, con o sin +51. Devuelve "987 654 321" o null si es inválido. */
export function normalizarCelular(valor: string): string | null {
  let digitos = valor.replace(/[\s-]/g, '');
  if (digitos.startsWith('+51')) digitos = digitos.slice(3);
  else if (digitos.startsWith('51') && digitos.length === 11) digitos = digitos.slice(2);
  return /^9\d{8}$/.test(digitos) ? `${digitos.slice(0, 3)} ${digitos.slice(3, 6)} ${digitos.slice(6)}` : null;
}

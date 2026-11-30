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

/** Número de documento completo, sin ocultar ni agregar el tipo (por ejemplo "46218357"). */
export function documentoCompleto(documento: string | null | undefined): string | null {
  return documento?.trim() || null;
}

/** Celular peruano: 9 dígitos que empiezan con 9, con o sin +51. Devuelve "987 654 321" o null si es inválido. */
export function normalizarCelular(valor: string): string | null {
  let digitos = valor.replace(/[\s-]/g, '');
  if (digitos.startsWith('+51')) digitos = digitos.slice(3);
  else if (digitos.startsWith('51') && digitos.length === 11) digitos = digitos.slice(2);
  return /^9\d{8}$/.test(digitos) ? `${digitos.slice(0, 3)} ${digitos.slice(3, 6)} ${digitos.slice(6)}` : null;
}

/**
 * Para el campo con prefijo +51 fijo: deja solo los 9 dígitos del celular
 * (quita espacios, guiones, letras y un +51 pegado). "+51 987 654 321" → "987654321".
 */
export function digitosCelular(valor: string | null | undefined): string {
  let digitos = (valor ?? '').replace(/\D/g, '');
  if (digitos.length > 9 && digitos.startsWith('51')) digitos = digitos.slice(2);
  return digitos.slice(0, 9);
}

/** Celular en grupos de 3 para que se lea mejor: "987654321" → "987 654 321" (mientras se escribe: "98765" → "987 65"). */
export function celularConEspacios(valor: string | null | undefined): string {
  return digitosCelular(valor).replace(/(\d{3})(?=\d)/g, '$1 ');
}

/**
 * Formatea el campo de celular mientras se escribe, sin mover el cursor de lugar:
 * deja solo los dígitos, agrega un espacio cada 3 y devuelve el valor ya formateado.
 */
export function formatearCelularEn(input: HTMLInputElement): string {
  const cursor = input.selectionStart ?? input.value.length;
  const digitosAntes = input.value.slice(0, cursor).replace(/\D/g, '').length;
  const valor = celularConEspacios(input.value);
  input.value = valor;
  let posicion = 0;
  for (let vistos = 0; posicion < valor.length && vistos < digitosAntes; posicion++) if (/\d/.test(valor[posicion])) vistos++;
  if (document.activeElement === input) input.setSelectionRange(posicion, posicion);
  return valor;
}

/** Correo de Gmail (misma regla que la API): letras, números y puntos, sin empezar, terminar ni repetir el punto. */
export function esCorreoGmail(valor: string): boolean {
  const correo = valor.trim().toLowerCase();
  return correo.length <= 160 && /^[a-z0-9](?:[a-z0-9.]*[a-z0-9])?@gmail\.com$/.test(correo) && !correo.includes('..');
}


/**
 * Qué le falta al celular, con un mensaje según el problema (null si está bien):
 * vacío, no empieza con 9, o faltan dígitos para llegar a 9.
 */
export function errorCelular(valor: string | null | undefined, vacio = 'Escribe el número de celular.'): string | null {
  const digitos = digitosCelular(valor);
  if (!digitos) return vacio;
  if (digitos[0] !== '9') return 'El celular debe empezar con 9.';
  const faltan = 9 - digitos.length;
  if (faltan > 0) return `Faltan ${faltan} ${faltan === 1 ? 'dígito' : 'dígitos'}: el celular debe tener 9 dígitos.`;
  return null;
}
export const MENSAJE_GMAIL = 'Escribe un correo de Gmail, por ejemplo nombre@gmail.com.';

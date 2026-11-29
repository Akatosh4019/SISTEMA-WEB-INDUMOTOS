/**
 * Reglas de composición de la contraseña temporal que asigna Administración.
 * Son las mismas que valida la API (RestablecerClave): de 12 a 100 caracteres, con mayúscula,
 * minúscula, número y símbolo, sin espacios.
 */
export interface ReglaClave { clave: string; texto: string; ok: boolean; }

export function reglasDeComposicion(valor: string): ReglaClave[] {
  return [
    { clave: 'largo', texto: 'De 12 a 100 caracteres', ok: valor.length >= 12 && valor.length <= 100 },
    { clave: 'mayuscula', texto: 'Una letra mayúscula', ok: /[A-ZÁÉÍÓÚÑ]/.test(valor) },
    { clave: 'minuscula', texto: 'Una letra minúscula', ok: /[a-záéíóúñ]/.test(valor) },
    { clave: 'numero', texto: 'Un número', ok: /\d/.test(valor) },
    { clave: 'simbolo', texto: 'Un símbolo (por ejemplo ! # $ % *)', ok: /[^\p{L}\p{N}\s]/u.test(valor) },
    { clave: 'espacios', texto: 'Sin espacios', ok: !!valor && !/\s/.test(valor) }
  ];
}

export function cumpleComposicion(valor: string): boolean {
  return reglasDeComposicion(valor).every(regla => regla.ok);
}

const MAYUSCULAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MINUSCULAS = 'abcdefghijkmnpqrstuvwxyz';
const NUMEROS = '23456789';
const SIMBOLOS = '!#$%&*?@+=-';

/** Genera una contraseña de 16 caracteres que cumple todas las reglas (sin caracteres confusos como 0/O o 1/l). */
export function generarClaveTemporal(largo = 16): string {
  const azar = (limite: number) => {
    // Rechazo de valores sesgados para que cada carácter tenga la misma probabilidad.
    const maximo = Math.floor(0x100000000 / limite) * limite;
    const caja = new Uint32Array(1);
    do crypto.getRandomValues(caja); while (caja[0] >= maximo);
    return caja[0] % limite;
  };
  const elegir = (conjunto: string) => conjunto[azar(conjunto.length)];
  const todos = MAYUSCULAS + MINUSCULAS + NUMEROS + SIMBOLOS;
  const letras = [elegir(MAYUSCULAS), elegir(MINUSCULAS), elegir(NUMEROS), elegir(SIMBOLOS)];
  while (letras.length < largo) letras.push(elegir(todos));
  for (let i = letras.length - 1; i > 0; i--) {
    const j = azar(i + 1);
    [letras[i], letras[j]] = [letras[j], letras[i]];
  }
  return letras.join('');
}

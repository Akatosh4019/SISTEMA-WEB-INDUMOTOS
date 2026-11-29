/**
 * Política única de contraseñas de Indumotos (la misma que valida la API en PoliticaClave):
 * de 12 a 100 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios y, cuando se conoce
 * la cuenta, sin el usuario ni palabras del nombre (de 4 letras o más).
 */
export interface ReglaClave { clave: string; texto: string; ok: boolean; }

type DatoPersonal = string | null | undefined;

const normalizar = (valor: string) => valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** True si la contraseña contiene el usuario o una palabra del nombre de 4 letras o más (sin distinguir tildes). */
export function contieneDatoPersonal(valor: string, personales: DatoPersonal[]): boolean {
  const texto = normalizar(valor);
  return personales.some(dato => !!dato && normalizar(dato).split(/[^a-z0-9]+/).some(parte => parte.length >= 4 && texto.includes(parte)));
}

/** Reglas de la contraseña. Si se pasan el usuario y el nombre, se agrega la regla de no contenerlos. */
export function reglasDeComposicion(valor: string, personales?: DatoPersonal[]): ReglaClave[] {
  const reglas = [
    { clave: 'largo', texto: 'De 12 a 100 caracteres', ok: valor.length >= 12 && valor.length <= 100 },
    { clave: 'mayuscula', texto: 'Una letra mayúscula', ok: /[A-ZÁÉÍÓÚÑ]/.test(valor) },
    { clave: 'minuscula', texto: 'Una letra minúscula', ok: /[a-záéíóúñ]/.test(valor) },
    { clave: 'numero', texto: 'Un número', ok: /\d/.test(valor) },
    { clave: 'simbolo', texto: 'Un símbolo (por ejemplo ! # $ % *)', ok: /[^\p{L}\p{N}\s]/u.test(valor) },
    { clave: 'espacios', texto: 'Sin espacios', ok: !!valor && !/\s/.test(valor) }
  ];
  if (personales?.some(dato => !!dato))
    reglas.push({ clave: 'personal', texto: 'Sin el nombre ni el usuario', ok: !!valor && !contieneDatoPersonal(valor, personales) });
  return reglas;
}

export function cumpleComposicion(valor: string, personales?: DatoPersonal[]): boolean {
  return reglasDeComposicion(valor, personales).every(regla => regla.ok);
}

const MAYUSCULAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MINUSCULAS = 'abcdefghijkmnpqrstuvwxyz';
const NUMEROS = '23456789';
const SIMBOLOS = '!#$%&*?@+=-';

/** Generador único de contraseñas (inicial y temporal): 16 caracteres que cumplen todas las reglas, sin 0/O ni 1/l. */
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

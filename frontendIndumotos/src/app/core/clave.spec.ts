import { cumpleComposicion, generarClaveTemporal, reglasDeComposicion } from './clave';

describe('reglas de la contraseña temporal', () => {
  it('exige largo, mayúscula, minúscula, número, símbolo y sin espacios', () => {
    expect(cumpleComposicion('Temporal-2026!')).toBe(true);
    expect(cumpleComposicion('temporal-2026!')).toBe(false); // sin mayúscula
    expect(cumpleComposicion('TEMPORAL-2026!')).toBe(false); // sin minúscula
    expect(cumpleComposicion('Temporal-Clave!')).toBe(false); // sin número
    expect(cumpleComposicion('Temporal20261')).toBe(false); // sin símbolo
    expect(cumpleComposicion('Temp 2026-ab!')).toBe(false); // con espacio
    expect(cumpleComposicion('Te-2026!')).toBe(false); // corta
    const fallidas = reglasDeComposicion('abc').filter(r => !r.ok).map(r => r.clave);
    expect(fallidas).toEqual(['largo', 'mayuscula', 'numero', 'simbolo']);
  });

  it('genera contraseñas de 16 caracteres que siempre cumplen las reglas', () => {
    for (let i = 0; i < 200; i++) {
      const clave = generarClaveTemporal();
      expect(clave).toHaveLength(16);
      expect(cumpleComposicion(clave)).toBe(true);
    }
  });
});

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

describe('regla de datos personales', () => {
  it('rechaza el usuario o palabras del nombre, sin distinguir tildes', () => {
    const datos = ['cmendoza', 'Carlos Mendoza Ríos'];
    expect(cumpleComposicion('Mendoza-2026!x', datos)).toBe(false);
    expect(cumpleComposicion('Rios#Clave2026', datos)).toBe(false);
    expect(cumpleComposicion('Kx7#mPq2-Lw9z', datos)).toBe(true);
    expect(reglasDeComposicion('Kx7#mPq2-Lw9z').some(r => r.clave === 'personal')).toBe(false); // sin datos no se muestra
    expect(reglasDeComposicion('Mendoza-2026!x', datos).find(r => r.clave === 'personal')?.ok).toBe(false);
  });
});

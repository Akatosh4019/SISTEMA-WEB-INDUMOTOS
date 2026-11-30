import { celularConEspacios, documentoCompleto, esCorreoGmail, formatearCelularEn, iniciales, normalizarCelular, perfilDeRol } from './perfil-rol';

describe('perfil-rol', () => {
  it('muestra el celular en grupos de 3 mientras se escribe', () => {
    expect(celularConEspacios('98765')).toBe('987 65');
    expect(celularConEspacios('987654321')).toBe('987 654 321');
    expect(celularConEspacios('+51 987-654-321')).toBe('987 654 321');
    expect(celularConEspacios('9876543219999')).toBe('987 654 321'); // máximo 9 dígitos
    expect(celularConEspacios('abc')).toBe('');
    const input = document.createElement('input'); document.body.appendChild(input);
    input.value = '9876543'; input.focus(); input.setSelectionRange(7, 7);
    expect(formatearCelularEn(input)).toBe('987 654 3');
    expect(input.selectionStart).toBe(9); // el cursor queda al final de lo escrito
    input.remove();
  });

  it('solo acepta correos de Gmail', () => {
    expect(esCorreoGmail('Jade.Sanchez@gmail.com')).toBe(true);
    for (const malo of ['jade', 'jade@hotmail.com', 'jade@gmail.com.pe', '.jade@gmail.com', 'ja..de@gmail.com']) expect(esCorreoGmail(malo)).toBe(false);
  });

  it('toma las iniciales del nombre, no del usuario', () => {
    expect(iniciales('Administrador inicial', 'admin')).toBe('AI');
    expect(iniciales('María Ramos Quispe')).toBe('MR');
    expect(iniciales('', 'admin')).toBe('AD');
  });

  it('muestra el número de documento completo, sin el tipo', () => {
    expect(documentoCompleto(' 45871236 ')).toBe('45871236');
    expect(documentoCompleto(null)).toBeNull();
    expect(documentoCompleto('')).toBeNull();
  });

  it('normaliza celulares peruanos igual que la API', () => {
    for (const ok of ['987654321', '987 654 321', '+51 987 654 321', '51987654321']) expect(normalizarCelular(ok)).toBe('987 654 321');
    for (const malo of ['98765', '887654321', '9876543210', '01 4567890', '']) expect(normalizarCelular(malo)).toBeNull();
  });

  it('solo Administración edita todos sus datos y cada rol muestra dónde trabaja', () => {
    expect(perfilDeRol('ADMIN', null)).toEqual({ compartida: false, editaTodo: true, alcance: { etiqueta: 'Alcance', valor: 'Todas las sedes' } });
    for (const rol of ['ALMACEN', 'INVENTARIOS', 'COMERCIAL', 'FACTURACION', 'ENSAMBLAJE', 'VITRINA'])
      expect(perfilDeRol(rol, 'Tienda Puruchuco').editaTodo).toBe(false);
    expect(perfilDeRol('COMERCIAL', 'Tienda Puruchuco').alcance).toEqual({ etiqueta: 'Tienda', valor: 'Tienda Puruchuco' });
    expect(perfilDeRol('FACTURACION', null).alcance?.aviso).toBeTruthy();
    // En los roles de área el área es el mismo rol: no se repite.
    for (const rol of ['ALMACEN', 'INVENTARIOS', 'ENSAMBLAJE', 'SUPERVISOR']) expect(perfilDeRol(rol, null).alcance).toBeNull();
    expect(perfilDeRol('VITRINA', 'Tienda Puruchuco').compartida).toBe(true);
  });
});

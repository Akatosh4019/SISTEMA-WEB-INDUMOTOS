import { Contexto, excelRotacion, excelVentas, filasRotacion, nombreArchivo, pdfRotacion, pdfVentas } from './exportar-informe';
import { Reporte } from '../models/reportes.model';
import { ModeloRotacion, ReporteRotacion } from '../models/rotacion-stock.model';

const ctx: Contexto = { titulo: 'Reporte de ventas', detalle: 'Ventas de los últimos 30 días · del 30/10/2026 al 28/11/2026',
  usuario: 'admin', generado: new Date('2026-11-29T15:00:00Z') };

const ventas: Reporte = {
  periodo: 'MES', desde: '2026-10-30', hasta: '2026-11-28', unidadesVendidas: 4, importeTotal: 40000,
  masVendidos: [{ marca: 'Honda', modelo: 'CB 190R', cantidad: 3, importe: 29400 }],
  menosVendidos: [{ marca: 'Bajaj', modelo: 'Pulsar N 250', cantidad: 0, importe: 0 }],
  porTienda: [{ tienda: 'Tienda Puruchuco', cantidad: 3, importe: 30000 }, { tienda: 'Tienda norte', cantidad: 1, importe: 10000 }],
  serie: [{ fecha: '2026-11-27', cantidad: 1 }, { fecha: '2026-11-28', cantidad: 3 }],
  stock: [{ marca: 'Honda', modelo: 'CB 190R', total: 6, enAlmacen: 3, enTienda: 1, enCamino: 1, otrasSedes: 1 }],
  porSede: [{ sede: 'Almacén Puruchuco', tipo: 'ALMACEN', enSede: 3, llegando: 0 }, { sede: 'Tienda Puruchuco', tipo: 'TIENDA', enSede: 1, llegando: 1 },
    { sede: 'Taller Puruchuco', tipo: 'TALLER', enSede: 1, llegando: 0 }]
};

function modelo(nombre: string, rotacion: ModeloRotacion['rotacion'], extra: Partial<ModeloRotacion> = {}): ModeloRotacion {
  return { marca: 'Honda', modelo: nombre, rotacion, vendidas: 3, ventaMensual: 1, enAlmacen: 2, enTienda: 1, enCamino: 0, otrasSedes: 0, stock: 3,
    minimoSugerido: 1, faltante: 0, sinStockEnTienda: false, tiendasSinStock: [], ...extra };
}
const modelos = [
  modelo('CB 190R', 'ALTA', { enTienda: 0, faltante: 1, sinStockEnTienda: true, tiendasSinStock: ['Tienda norte'] }),
  ...Array.from({ length: 24 }, (_, i) => modelo(`Modelo ${i + 1}`, i % 2 ? 'BAJA' : 'SIN_VENTAS'))
];
const rotacion: ReporteRotacion = {
  dias: 90, desde: '2026-09-01', hasta: '2026-11-29', criterio: '', tienda: null, tiendas: [],
  resumen: { alta: 1, media: 0, baja: 12, sinVentas: 12, alertasTienda: 1, conFaltante: 1 }, modelos
};

/** Texto de un PDF de jsPDF (sin comprimir): sirve para comprobar el contenido. */
const texto = (pdf: { output: (tipo: 'arraybuffer') => ArrayBuffer }) => new TextDecoder('latin1').decode(pdf.output('arraybuffer'));

describe('Exportar Reportes', () => {
  it('el PDF de ventas lleva la marca, los indicadores, las tablas y el pie en cada página', async () => {
    const pdf = await pdfVentas(ventas, ctx);
    const contenido = texto(pdf);
    for (const esperado of ['INDUMOTOS', 'Reporte de ventas', 'MOTOS VENDIDAS', 'Ventas por tienda', 'Tienda Puruchuco',
      'Modelos m\xe1s vendidos', 'Stock por sede', 'Taller Puruchuco', 'Otras sedes', 'Stock actual por modelo', 'Documento de uso interno', 'P\xe1gina 1 de'])
      expect(contenido).toContain(esperado);
    expect(pdf.getNumberOfPages()).toBeGreaterThanOrEqual(1);
  });

  it('el PDF de rotación es horizontal, incluye todos los modelos del filtro y el aviso de tienda', async () => {
    const pdf = await pdfRotacion(rotacion, modelos, { ...ctx, titulo: 'Rotación y stock mínimo' });
    expect(pdf.internal.pageSize.getWidth()).toBeGreaterThan(pdf.internal.pageSize.getHeight());
    const contenido = texto(pdf);
    expect(contenido).toContain('Modelo 24');
    expect(contenido).toContain('Falta en tiendas');
    expect(contenido).toContain('Atenci\xf3n: 1 modelo de alta rotaci\xf3n falta en alguna tienda');
  });

  it('el PDF sigue el tema oscuro: fondo oscuro en todas las páginas y la marca igual', async () => {
    const oscuro = await pdfRotacion(rotacion, modelos, { ...ctx, titulo: 'Rotación y stock mínimo', tema: 'dark' });
    const claro = await pdfRotacion(rotacion, modelos, { ...ctx, titulo: 'Rotación y stock mínimo', tema: 'light' });
    const contenido = texto(oscuro);
    // Fondo de página del tema oscuro (13, 22, 37) en cada página; el claro no lo tiene.
    const fondo = /0\.05 0\.09 0\.15 rg/g;
    expect((contenido.match(fondo) ?? []).length).toBeGreaterThanOrEqual(oscuro.getNumberOfPages());
    expect(texto(claro).match(fondo)).toBeNull();
    expect(contenido).toContain('INDUMOTOS');
  });

  it('el Excel de rotación tiene título, encabezado azul, colores por nivel, filtro y encabezado fijo', async () => {
    const libro = await excelRotacion(rotacion, modelos, { ...ctx, titulo: 'Rotación y stock mínimo' });
    const hoja = libro.getWorksheet('Rotación y stock')!;
    expect(hoja.getCell('A1').value).toBe('INDUMOTOS  ·  Rotación y stock mínimo');
    expect(hoja.getCell('A5').value).toBe('Marca');
    expect((hoja.getCell('A5').fill as { fgColor: { argb: string } }).fgColor.argb).toBe('FF193D61');
    expect(hoja.getCell('C6').value).toBe('Alta');
    expect((hoja.getCell('C6').fill as { fgColor: { argb: string } }).fgColor.argb).toBe('FFDCF2E5');
    expect(hoja.getCell('I5').value).toBe('Otras sedes');
    expect(hoja.getCell('M6').value).toBe('Tienda norte');
    expect(hoja.getCell('D6').numFmt).toBe('#,##0');
    expect(hoja.views[0]).toMatchObject({ state: 'frozen', ySplit: 5 });
    expect(hoja.autoFilter).toBeTruthy();
    expect(hoja.rowCount).toBeGreaterThanOrEqual(5 + modelos.length);
    expect(libro.getWorksheet('Resumen')).toBeTruthy();
  });

  it('el Excel de ventas separa resumen, ventas por fecha, tiendas, modelos y stock, con soles', async () => {
    const libro = await excelVentas(ventas, ctx);
    expect(libro.worksheets.map(h => h.name)).toEqual(['Resumen', 'Ventas por día', 'Por tienda', 'Modelos', 'Stock por modelo', 'Stock por sede']);
    const porModelo = libro.getWorksheet('Stock por modelo')!;
    expect(porModelo.getCell('F5').value).toBe('Otras sedes');
    expect(porModelo.getCell('F6').value).toBe(1);
    const sedes = libro.getWorksheet('Stock por sede')!;
    expect(sedes.getCell('B8').value).toBe('Taller');
    expect(sedes.getCell('C9').value).toBe(5);
    const tiendas = libro.getWorksheet('Por tienda')!;
    expect(tiendas.getCell('A6').value).toBe('Tienda Puruchuco');
    expect(tiendas.getCell('C6').numFmt).toBe('"S/" #,##0.00');
    expect(tiendas.getCell('A8').value).toBe('Total');
    expect(tiendas.getCell('C8').value).toBe(40000);
    const resumen = libro.getWorksheet('Resumen')!;
    expect(resumen.getCell('B7').numFmt).toBe('"S/" #,##0.00');
  });

  it('el archivo de Excel generado se puede volver a abrir con sus datos', async () => {
    const libro = await excelRotacion(rotacion, modelos, ctx);
    const datos = await libro.xlsx.writeBuffer();
    const modulo = await import('exceljs');
    const ExcelJS = (modulo as unknown as { default?: typeof modulo }).default ?? modulo;
    const abierto = new ExcelJS.Workbook();
    await abierto.xlsx.load(datos as ArrayBuffer);
    expect(abierto.getWorksheet('Rotación y stock')!.getCell('B6').value).toBe('CB 190R');
  });

  it('la fila de rotación no agrega «Otras sedes» ni la columna de tiendas cuando el reporte es de una tienda', () => {
    expect(filasRotacion(modelos.slice(0, 1), true)[0]).toHaveLength(13);
    expect(filasRotacion(modelos.slice(0, 1), false)[0]).toHaveLength(11);
  });

  it('el nombre del archivo no tiene tildes ni caracteres prohibidos', () => {
    expect(nombreArchivo('Rotación y stock Indumotos Tienda: norte 2026-11-29', 'pdf')).toBe('Rotacion y stock Indumotos Tienda- norte 2026-11-29.pdf');
  });
});

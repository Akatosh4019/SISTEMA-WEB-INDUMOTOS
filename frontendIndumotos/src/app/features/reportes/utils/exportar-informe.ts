import type { Cell, Workbook, Worksheet } from 'exceljs';
import type { jsPDF } from 'jspdf';
import type { ModeloRotacion, ReporteRotacion, Rotacion } from '../models/rotacion-stock.model';
import type { Reporte } from '../models/reportes.model';

/**
 * Exportación de Reportes a PDF y Excel con el diseño de Indumotos.
 * Las librerías (jspdf, jspdf-autotable y exceljs) se cargan solo al exportar, así la página no pesa más.
 * El archivo se genera en el navegador y se descarga directo: no usa la ventana de impresión ni cambia la pantalla.
 * El PDF sigue el tema que está usando la persona (claro u oscuro); el Excel siempre es claro, como una hoja de cálculo.
 */

/** Datos comunes del encabezado de cada informe. */
export interface Contexto {
  titulo: string;
  /** Periodo, tienda o filtro, por ejemplo "Últimos 30 días · del 30/10/2026 al 28/11/2026". */
  detalle: string;
  usuario: string | null;
  generado: Date;
  /** Tema de la pantalla al exportar: el PDF se genera con los mismos colores. */
  tema?: 'light' | 'dark';
}

// ---------------------------------------------------------------- Colores de la marca (RGB y ARGB para Excel)
const MARINO: [number, number, number] = [25, 61, 97];
const MARINO_OSCURO: [number, number, number] = [15, 38, 64];
const DORADO: [number, number, number] = [242, 194, 48];
const AZUL: [number, number, number] = [34, 87, 166];
const TEXTO: [number, number, number] = [30, 41, 59];
const GRIS: [number, number, number] = [100, 116, 139];
const BORDE: [number, number, number] = [216, 225, 236];
const FONDO_SUAVE: [number, number, number] = [244, 247, 251];

/** Color de cada nivel de rotación: fondo suave y texto. */
export const COLOR_ROTACION: Record<Rotacion, { nombre: string; fondo: [number, number, number]; texto: [number, number, number] }> = {
  ALTA: { nombre: 'Alta', fondo: [220, 242, 229], texto: [22, 101, 52] },
  MEDIA: { nombre: 'Media', fondo: [221, 233, 251], texto: [30, 64, 175] },
  BAJA: { nombre: 'Baja', fondo: [254, 243, 199], texto: [146, 92, 9] },
  SIN_VENTAS: { nombre: 'Sin ventas', fondo: [238, 241, 245], texto: [71, 85, 105] }
};

type Rgb = [number, number, number];
/** Colores del PDF según el tema. La banda de la marca y el encabezado de las tablas son iguales en ambos. */
interface Paleta {
  fondo: Rgb | null; tarjeta: Rgb; borde: Rgb; texto: Rgb; gris: Rgb; titulo: Rgb; barra: Rgb;
  fila: Rgb; filaAlterna: Rgb; rojo: Rgb; ambar: Rgb;
  alerta: { fondo: Rgb; borde: Rgb; texto: Rgb };
  rotacion: Record<Rotacion, { fondo: Rgb; texto: Rgb }>;
}
const CLARA: Paleta = {
  fondo: null, tarjeta: FONDO_SUAVE, borde: BORDE, texto: TEXTO, gris: GRIS, titulo: MARINO, barra: MARINO,
  fila: [255, 255, 255], filaAlterna: [250, 251, 253], rojo: [185, 28, 28], ambar: [146, 92, 9],
  alerta: { fondo: [254, 243, 199], borde: [245, 200, 90], texto: [146, 92, 9] },
  rotacion: { ALTA: COLOR_ROTACION.ALTA, MEDIA: COLOR_ROTACION.MEDIA, BAJA: COLOR_ROTACION.BAJA, SIN_VENTAS: COLOR_ROTACION.SIN_VENTAS }
};
const OSCURA: Paleta = {
  fondo: [13, 22, 37], tarjeta: [22, 35, 56], borde: [45, 62, 88], texto: [226, 232, 240], gris: [148, 163, 184],
  titulo: [147, 187, 245], barra: [96, 150, 230], fila: [17, 28, 46], filaAlterna: [22, 35, 56], rojo: [248, 113, 113],
  ambar: [251, 191, 36],
  alerta: { fondo: [66, 46, 10], borde: [161, 98, 7], texto: [253, 224, 71] },
  rotacion: {
    ALTA: { fondo: [20, 83, 45], texto: [134, 239, 172] }, MEDIA: { fondo: [30, 58, 138], texto: [191, 219, 254] },
    BAJA: { fondo: [113, 63, 18], texto: [253, 224, 71] }, SIN_VENTAS: { fondo: [51, 65, 85], texto: [203, 213, 225] }
  }
};
/** Paleta del PDF que se está generando (se elige al crear el documento). */
let P: Paleta = CLARA;

const argb = (c: [number, number, number]) => 'FF' + c.map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const SOLES = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
const ENTERO = new Intl.NumberFormat('es-PE');
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const soles = (v: number) => SOLES.format(v ?? 0);
export function fechaCorta(iso: string): string { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }
export function generadoEl(fecha: Date): string {
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short' }).format(fecha);
}
/** "30/10" por día o "Nov 2026" por mes. */
export function etiquetaPunto(iso: string, porMes: boolean): string {
  const [a, m, d] = iso.split('-');
  return porMes ? `${MESES[+m - 1]} ${a}` : `${d}/${m}`;
}

/** Nombre de archivo seguro: sin tildes ni caracteres que Windows no acepta. */
export function nombreArchivo(base: string, extension: 'pdf' | 'xlsx'): string {
  const limpio = base.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
  return `${limpio}.${extension}`;
}

export function descargarArchivo(nombre: string, datos: Blob): void {
  const url = URL.createObjectURL(datos);
  const enlace = document.createElement('a');
  enlace.href = url; enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ================================================================= PDF

type AutoTable = (doc: jsPDF, opciones: Record<string, unknown>) => void;
interface Lienzo { doc: jsPDF; tabla: AutoTable; ancho: number; alto: number; y: number; }

const MARGEN = 14;
const INICIO = 36;

/** Páginas que ya tienen el fondo del tema oscuro (se pinta una sola vez, antes del contenido). */
const conFondo = new WeakMap<jsPDF, Set<number>>();
function fondoPagina(doc: jsPDF): void {
  if (!P.fondo) return;
  const pagina = doc.getCurrentPageInfo().pageNumber, pintadas = conFondo.get(doc) ?? new Set<number>();
  if (pintadas.has(pagina)) return;
  pintadas.add(pagina); conFondo.set(doc, pintadas);
  doc.setFillColor(...P.fondo);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), doc.internal.pageSize.getHeight(), 'F');
}

async function nuevoPdf(orientacion: 'portrait' | 'landscape', tema: Contexto['tema']): Promise<Lienzo> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  P = tema === 'dark' ? OSCURA : CLARA;
  const doc = new jsPDF({ orientation: orientacion, unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal');
  fondoPagina(doc);
  return { doc, tabla: autoTable as unknown as AutoTable, ancho: doc.internal.pageSize.getWidth(), alto: doc.internal.pageSize.getHeight(), y: INICIO };
}

/** Encabezado azul con la marca y pie con aviso y número de página, en todas las páginas. */
function marcoDePaginas(l: Lienzo, ctx: Contexto): void {
  const { doc, ancho, alto } = l;
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    // Banda de la marca
    doc.setFillColor(...MARINO_OSCURO); doc.rect(0, 0, ancho, 22, 'F');
    doc.setFillColor(...MARINO); doc.rect(0, 22, ancho, 1.2, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(255, 255, 255);
    doc.text('INDUMOTOS', MARGEN, 12.5, { charSpace: 0.6 });
    // Barras de la marca (dorado, azul, dorado)
    doc.setFillColor(...DORADO); doc.rect(MARGEN, 15.2, 7, 1.3, 'F');
    doc.setFillColor(...AZUL); doc.rect(MARGEN + 8.5, 15.2, 10, 1.3, 'F');
    doc.setFillColor(...DORADO); doc.rect(MARGEN + 20, 15.2, 7, 1.3, 'F');
    // Título y detalle a la derecha
    doc.setFontSize(12.5); doc.text(ctx.titulo, ancho - MARGEN, 11, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...DORADO);
    doc.text(ctx.detalle, ancho - MARGEN, 16.5, { align: 'right' });
    // Datos de generación
    doc.setFontSize(8); doc.setTextColor(...P.gris);
    doc.text(`Generado el ${generadoEl(ctx.generado)}${ctx.usuario ? ' · por ' + ctx.usuario : ''}`, MARGEN, 29.5);
    // Pie
    doc.setDrawColor(...P.borde); doc.setLineWidth(0.3); doc.line(MARGEN, alto - 12, ancho - MARGEN, alto - 12);
    doc.setFontSize(7.5); doc.setTextColor(...P.gris);
    doc.text('Documento de uso interno de Indumotos · Contiene información de ventas: no compartir fuera de Administración.', MARGEN, alto - 7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${i} de ${total}`, ancho - MARGEN, alto - 7.5, { align: 'right' });
  }
}

/** Salta de página si lo que sigue no entra. */
function espacio(l: Lienzo, necesario: number): void {
  if (l.y + necesario > l.alto - 18) { l.doc.addPage(); fondoPagina(l.doc); l.y = INICIO; }
}

function seccion(l: Lienzo, titulo: string, nota = ''): void {
  espacio(l, 22);
  const { doc } = l;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(...P.titulo);
  doc.text(titulo, MARGEN, l.y);
  doc.setFillColor(...DORADO); doc.rect(MARGEN, l.y + 1.6, 12, 0.9, 'F');
  if (nota) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...P.gris); doc.text(nota, l.ancho - MARGEN, l.y, { align: 'right' }); }
  l.y += 6;
}

/** Tarjetas de indicadores en una fila. */
function tarjetas(l: Lienzo, datos: { etiqueta: string; valor: string; acento?: [number, number, number] }[]): void {
  const { doc } = l;
  const espacioEntre = 4, ancho = (l.ancho - MARGEN * 2 - espacioEntre * (datos.length - 1)) / datos.length, alto = 19;
  espacio(l, alto + 6);
  datos.forEach((t, i) => {
    const x = MARGEN + i * (ancho + espacioEntre);
    doc.setFillColor(...P.tarjeta); doc.setDrawColor(...P.borde); doc.setLineWidth(0.3);
    doc.roundedRect(x, l.y, ancho, alto, 2, 2, 'FD');
    doc.setFillColor(...(t.acento ?? P.titulo)); doc.rect(x, l.y + 3, 1.2, alto - 6, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...P.gris);
    doc.text(t.etiqueta.toUpperCase(), x + 5, l.y + 6.5, { charSpace: 0.2 });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(...P.texto);
    doc.text(t.valor, x + 5, l.y + 14.5);
  });
  l.y += alto + 8;
}

/** Gráfico de barras sencillo (una serie, un solo tono) con eje y etiquetas. */
function grafico(l: Lienzo, puntos: { etiqueta: string; valor: number }[]): void {
  const { doc } = l;
  const alto = 52, izq = MARGEN + 8, der = l.ancho - MARGEN, base = l.y + alto;
  espacio(l, alto + 12);
  const maximo = Math.max(4, ...puntos.map(p => p.valor));
  const tope = [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find(v => v >= maximo) ?? maximo;
  doc.setDrawColor(...P.borde); doc.setLineWidth(0.2); doc.setFontSize(7); doc.setTextColor(...P.gris); doc.setFont('helvetica', 'normal');
  for (const marca of [0, tope / 2, tope]) {
    const y = base - (marca / tope) * alto;
    doc.line(izq, y, der, y);
    doc.text(ENTERO.format(marca), izq - 2, y + 1, { align: 'right' });
  }
  const banda = (der - izq) / Math.max(1, puntos.length), anchoBarra = Math.min(9, banda * 0.62);
  const cada = puntos.length > 16 ? Math.ceil(puntos.length / 12) : 1;
  puntos.forEach((p, i) => {
    const cx = izq + banda * i + banda / 2;
    if (p.valor > 0) {
      const h = Math.max(0.8, (p.valor / tope) * alto);
      doc.setFillColor(...P.barra); doc.roundedRect(cx - anchoBarra / 2, base - h, anchoBarra, h, 0.6, 0.6, 'F');
      if (puntos.length <= 16) { doc.setTextColor(...P.texto); doc.setFont('helvetica', 'bold'); doc.text(String(p.valor), cx, base - h - 1.5, { align: 'center' }); doc.setFont('helvetica', 'normal'); }
    }
    if (i % cada === 0) { doc.setTextColor(...P.gris); doc.text(p.etiqueta, cx, base + 4.5, { align: 'center' }); }
  });
  l.y = base + 12;
}

const estiloTabla = () => ({
  theme: 'grid',
  styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2.2, textColor: P.texto, fillColor: P.fila, lineColor: P.borde, lineWidth: 0.15, valign: 'middle' },
  headStyles: { fillColor: MARINO, textColor: [255, 255, 255], fontStyle: 'bold', lineColor: MARINO },
  footStyles: { fillColor: P.tarjeta, textColor: P.texto, fontStyle: 'bold' },
  alternateRowStyles: { fillColor: P.filaAlterna },
  margin: { left: MARGEN, right: MARGEN, top: INICIO, bottom: 18 }
});

function tabla(l: Lienzo, opciones: Record<string, unknown>): void {
  espacio(l, 24);
  // Los títulos y totales de columnas numéricas se alinean a la derecha, igual que sus valores.
  const columnas = (opciones['columnStyles'] ?? {}) as Record<string, { halign?: string }>;
  const propio = opciones['didParseCell'] as ((d: unknown) => void) | undefined;
  const didParseCell = (d: { section: string; column: { index: number }; cell: { styles: Record<string, unknown> } }) => {
    const alineacion = columnas[d.column.index]?.halign;
    if ((d.section === 'head' || d.section === 'foot') && alineacion) d.cell.styles['halign'] = alineacion;
    propio?.(d);
  };
  // Las páginas nuevas que agrega la tabla reciben el fondo del tema antes de dibujar sus filas.
  l.tabla(l.doc, { ...estiloTabla(), startY: l.y, ...opciones, didParseCell, willDrawPage: () => fondoPagina(l.doc) });
  l.y = ((l.doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY) + 9;
}

const DERECHA = { halign: 'right' };

const TIPOS_SEDE: Record<string, string> = { ALMACEN: 'Almacén', TIENDA: 'Tienda', TALLER: 'Taller', DESPACHO: 'Despacho' };
/** Nombre legible del tipo de sede. */
export function tipoSede(tipo: string): string { return TIPOS_SEDE[tipo] ?? (tipo === '-' ? '—' : tipo.charAt(0) + tipo.slice(1).toLowerCase()); }

/** PDF de la pestaña Ventas. */
export async function pdfVentas(r: Reporte, ctx: Contexto): Promise<jsPDF> {
  const l = await nuevoPdf('portrait', ctx.tema);
  const promedio = r.unidadesVendidas ? r.importeTotal / r.unidadesVendidas : 0;
  const stock = r.stock.reduce((s, x) => s + x.total, 0);
  tarjetas(l, [
    { etiqueta: 'Motos vendidas', valor: ENTERO.format(r.unidadesVendidas) },
    { etiqueta: 'Importe vendido', valor: soles(r.importeTotal), acento: DORADO },
    { etiqueta: 'Precio promedio', valor: soles(promedio), acento: AZUL },
    { etiqueta: 'Motos en stock', valor: ENTERO.format(stock) }
  ]);
  const porMes = r.periodo === 'ANIO';
  seccion(l, `Motos vendidas ${porMes ? 'por mes' : 'por día'}`);
  if (r.unidadesVendidas) grafico(l, r.serie.map(p => ({ etiqueta: etiquetaPunto(p.fecha, porMes), valor: p.cantidad })));
  else { l.doc.setFontSize(9); l.doc.setTextColor(...P.gris); l.doc.text('No hubo ventas en este periodo.', MARGEN, l.y + 2); l.y += 10; }

  seccion(l, 'Ventas por tienda');
  tabla(l, {
    head: [['Tienda', 'Motos', 'Importe']],
    body: r.porTienda.length ? r.porTienda.map(t => [t.tienda, ENTERO.format(t.cantidad), soles(t.importe)]) : [['Sin ventas en este periodo', '', '']],
    foot: r.porTienda.length ? [['Total', ENTERO.format(r.unidadesVendidas), soles(r.importeTotal)]] : undefined,
    columnStyles: { 1: DERECHA, 2: DERECHA }
  });

  seccion(l, 'Modelos más vendidos');
  tabla(l, {
    head: [['#', 'Marca', 'Modelo', 'Motos', 'Importe']],
    body: r.masVendidos.length ? r.masVendidos.map((m, i) => [i + 1, m.marca, m.modelo, ENTERO.format(m.cantidad), soles(m.importe)]) : [['', 'Sin ventas en este periodo', '', '', '']],
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 3: DERECHA, 4: DERECHA }
  });

  seccion(l, 'Modelos menos vendidos', 'Incluye modelos activos o con stock que no vendieron');
  tabla(l, {
    head: [['#', 'Marca', 'Modelo', 'Motos', 'Importe']],
    body: r.menosVendidos.map((m, i) => [i + 1, m.marca, m.modelo, ENTERO.format(m.cantidad), soles(m.importe)]),
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 3: DERECHA, 4: DERECHA }
  });

  seccion(l, 'Stock por sede', 'Motos sin vender hoy; no depende del periodo');
  const porSede = r.porSede ?? [];
  tabla(l, {
    head: [['Sede', 'Tipo', 'En la sede', 'En camino hacia ella']],
    body: porSede.length ? porSede.map(s => [s.sede, tipoSede(s.tipo), ENTERO.format(s.enSede), ENTERO.format(s.llegando)]) : [['Sin motos en stock', '', '', '']],
    foot: porSede.length ? [['Total', '', ENTERO.format(porSede.reduce((t, s) => t + s.enSede, 0)), ENTERO.format(porSede.reduce((t, s) => t + s.llegando, 0))]] : undefined,
    columnStyles: { 2: DERECHA, 3: DERECHA }
  });

  seccion(l, 'Stock actual por modelo', 'No depende del periodo · Otras sedes: taller, despacho u otra');
  tabla(l, {
    head: [['Marca', 'Modelo', 'En almacén', 'En tienda', 'En camino', 'Otras sedes', 'Total']],
    body: r.stock.map(s => [s.marca, s.modelo, s.enAlmacen, s.enTienda, s.enCamino, s.otrasSedes ?? 0, s.total]),
    columnStyles: { 2: DERECHA, 3: DERECHA, 4: DERECHA, 5: DERECHA, 6: { halign: 'right', fontStyle: 'bold' } }
  });
  marcoDePaginas(l, ctx);
  return l.doc;
}

/** Filas de la tabla de rotación (las mismas para PDF y Excel). */
export function filasRotacion(modelos: ModeloRotacion[], empresa: boolean): (string | number)[][] {
  return modelos.map(m => {
    const fila: (string | number)[] = [m.marca, m.modelo, COLOR_ROTACION[m.rotacion].nombre, m.vendidas, Number(m.ventaMensual),
      m.enTienda, m.enAlmacen, m.enCamino];
    // «Otras sedes» (taller, despacho) solo en el reporte de toda la empresa, igual que en pantalla.
    if (empresa) fila.push(m.otrasSedes ?? 0);
    fila.push(m.stock, m.minimoSugerido, m.faltante);
    if (empresa) fila.push((m.tiendasSinStock ?? []).join(', '));
    return fila;
  });
}

function encabezadosRotacion(dias: number, empresa: boolean): string[] {
  const inicio = ['Marca', 'Modelo', 'Rotación', `Vendidas (${dias} d)`, 'Venta/mes', 'En tienda', 'Almacén', 'En camino'];
  const fin = ['Stock', 'Mínimo', 'Faltan'];
  return empresa ? [...inicio, 'Otras sedes', ...fin, 'Falta en tiendas'] : [...inicio, ...fin];
}

/** PDF de la pestaña Rotación y stock (todas las filas del filtro elegido, no solo la página visible). */
export async function pdfRotacion(r: ReporteRotacion, modelos: ModeloRotacion[], ctx: Contexto): Promise<jsPDF> {
  const l = await nuevoPdf('landscape', ctx.tema);
  const s = r.resumen;
  tarjetas(l, [
    { etiqueta: 'Alta rotación', valor: ENTERO.format(s.alta), acento: P.rotacion.ALTA.texto },
    { etiqueta: 'Media rotación', valor: ENTERO.format(s.media), acento: P.rotacion.MEDIA.texto },
    { etiqueta: 'Baja rotación', valor: ENTERO.format(s.baja), acento: P.rotacion.BAJA.texto },
    { etiqueta: 'Sin ventas', valor: ENTERO.format(s.sinVentas), acento: P.rotacion.SIN_VENTAS.texto },
    { etiqueta: 'Por reponer', valor: ENTERO.format(s.conFaltante), acento: P.rojo }
  ]);
  if (s.alertasTienda) {
    const { doc } = l;
    const texto = r.tienda
      ? `${s.alertasTienda} ${s.alertasTienda === 1 ? 'modelo de alta rotación no tiene' : 'modelos de alta rotación no tienen'} motos en ${r.tienda.nombre} ni envíos en camino.`
      : `${s.alertasTienda} ${s.alertasTienda === 1 ? 'modelo de alta rotación falta' : 'modelos de alta rotación faltan'} en alguna tienda. Conviene trasladar unidades desde almacén o pedirlas.`;
    doc.setFillColor(...P.alerta.fondo); doc.setDrawColor(...P.alerta.borde); doc.setLineWidth(0.3);
    doc.roundedRect(MARGEN, l.y, l.ancho - MARGEN * 2, 10, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...P.alerta.texto);
    doc.text('Atención: ' + texto, MARGEN + 4, l.y + 6.3);
    l.y += 16;
  }
  const empresa = !r.tienda;
  const o = empresa ? 1 : 0; // columna «Otras sedes»
  seccion(l, 'Rotación por modelo', `${modelos.length} ${modelos.length === 1 ? 'modelo' : 'modelos'}`);
  const filas = filasRotacion(modelos, empresa).map(f => f.map((v, i) => i === 4 ? new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 }).format(Number(v)) : v));
  tabla(l, {
    head: [encabezadosRotacion(r.dias, empresa)],
    body: filas.length ? filas : [['Ningún modelo en este filtro']],
    columnStyles: {
      2: { halign: 'center', fontStyle: 'bold' }, 3: DERECHA, 4: DERECHA, 5: DERECHA, 6: DERECHA, 7: DERECHA,
      ...(empresa ? { 8: DERECHA } : {}),
      [8 + o]: { halign: 'right', fontStyle: 'bold' }, [9 + o]: DERECHA, [10 + o]: DERECHA
    },
    didParseCell: (d: { section: string; column: { index: number }; row: { index: number }; cell: { styles: Record<string, unknown> } }) => {
      if (d.section !== 'body' || !modelos[d.row.index]) return;
      const m = modelos[d.row.index];
      if (d.column.index === 2) { const c = P.rotacion[m.rotacion]; d.cell.styles['fillColor'] = c.fondo; d.cell.styles['textColor'] = c.texto; }
      if (d.column.index === 10 + o && m.faltante > 0) { d.cell.styles['textColor'] = P.rojo; d.cell.styles['fontStyle'] = 'bold'; }
      if (d.column.index === 5 && m.sinStockEnTienda) { d.cell.styles['textColor'] = P.ambar; d.cell.styles['fontStyle'] = 'bold'; }
      if (d.column.index === 11 + o && m.tiendasSinStock?.length) d.cell.styles['textColor'] = P.ambar;
    }
  });
  const { doc } = l;
  espacio(l, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...P.gris);
  doc.text('Mínimo: lo que se vende en un mes. Faltan: mínimo menos el stock disponible.', MARGEN, l.y);
  marcoDePaginas(l, ctx);
  return l.doc;
}

// ================================================================= Excel

async function nuevoLibro(): Promise<Workbook> {
  const modulo = await import('exceljs');
  const ExcelJS = (modulo as unknown as { default?: typeof modulo }).default ?? modulo;
  const libro = new ExcelJS.Workbook();
  libro.creator = 'Indumotos';
  libro.created = new Date();
  return libro;
}

const BORDE_FINO = { style: 'thin' as const, color: { argb: argb(BORDE) } };

/** Título de la hoja: banda azul, detalle y datos de generación. Devuelve la fila donde empieza la tabla. */
function tituloHoja(hoja: Worksheet, columnas: number, ctx: Contexto, subtitulo: string): number {
  hoja.mergeCells(1, 1, 1, columnas);
  const t = hoja.getCell(1, 1);
  t.value = `INDUMOTOS  ·  ${subtitulo}`;
  t.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(MARINO_OSCURO) } };
  t.alignment = { vertical: 'middle', indent: 1 };
  hoja.getRow(1).height = 30;
  hoja.mergeCells(2, 1, 2, columnas);
  const d = hoja.getCell(2, 1);
  d.value = ctx.detalle;
  d.font = { name: 'Calibri', size: 11, bold: true, color: { argb: argb(MARINO) } };
  d.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDF4D8' } };
  d.alignment = { vertical: 'middle', indent: 1 };
  hoja.getRow(2).height = 20;
  hoja.mergeCells(3, 1, 3, columnas);
  const g = hoja.getCell(3, 1);
  g.value = `Generado el ${generadoEl(ctx.generado)}${ctx.usuario ? ' · por ' + ctx.usuario : ''} · Uso interno de Administración`;
  g.font = { name: 'Calibri', size: 9, italic: true, color: { argb: argb(GRIS) } };
  g.alignment = { indent: 1 };
  return 5;
}

interface Columna { titulo: string; ancho: number; formato?: string; centro?: boolean; }

/** Tabla con encabezado azul, bordes finos, filas alternas, filtro y encabezado fijo. */
function tablaHoja(hoja: Worksheet, fila: number, columnas: Columna[], datos: (string | number | null)[][], total?: (string | number | null)[]): number {
  columnas.forEach((c, i) => { const col = hoja.getColumn(i + 1); col.width = Math.max(col.width ?? 0, c.ancho); });
  const encabezado = hoja.getRow(fila);
  columnas.forEach((c, i) => {
    const celda = encabezado.getCell(i + 1);
    celda.value = c.titulo;
    celda.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(MARINO) } };
    celda.alignment = { vertical: 'middle', horizontal: c.formato || c.centro ? 'center' : 'left', wrapText: true };
    celda.border = { top: BORDE_FINO, left: BORDE_FINO, bottom: BORDE_FINO, right: BORDE_FINO };
  });
  encabezado.height = 22;
  datos.forEach((valores, r) => {
    const f = hoja.getRow(fila + 1 + r);
    valores.forEach((v, i) => {
      const celda = f.getCell(i + 1);
      celda.value = v;
      const c = columnas[i];
      celda.font = { name: 'Calibri', size: 11, color: { argb: argb(TEXTO) } };
      if (c?.formato) celda.numFmt = c.formato;
      celda.alignment = { vertical: 'middle', horizontal: c?.formato ? 'right' : c?.centro ? 'center' : 'left' };
      celda.border = { top: BORDE_FINO, left: BORDE_FINO, bottom: BORDE_FINO, right: BORDE_FINO };
      if (r % 2 === 1) celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF7F9FC' } };
    });
  });
  let fin = fila + datos.length;
  if (total) {
    fin += 1;
    const f = hoja.getRow(fin);
    total.forEach((v, i) => {
      const celda = f.getCell(i + 1);
      celda.value = v;
      celda.font = { name: 'Calibri', size: 11, bold: true, color: { argb: argb(MARINO) } };
      celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(FONDO_SUAVE) } };
      if (columnas[i]?.formato) { celda.numFmt = columnas[i].formato!; celda.alignment = { horizontal: 'right' }; }
      celda.border = { top: { style: 'medium', color: { argb: argb(MARINO) } }, bottom: BORDE_FINO, left: BORDE_FINO, right: BORDE_FINO };
    });
  }
  if (datos.length) hoja.autoFilter = { from: { row: fila, column: 1 }, to: { row: fila + datos.length, column: columnas.length } };
  hoja.views = [{ state: 'frozen', ySplit: fila, showGridLines: false }];
  return fin + 2;
}

const FORMATO_ENTERO = '#,##0';
const FORMATO_SOLES = '"S/" #,##0.00';

async function bajarLibro(libro: Workbook, nombre: string): Promise<void> {
  const datos = await libro.xlsx.writeBuffer();
  descargarArchivo(nombre, new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

/** Libro de Excel de la pestaña Ventas: resumen, ventas por fecha, por tienda, modelos y stock. */
export async function excelVentas(r: Reporte, ctx: Contexto): Promise<Workbook> {
  const libro = await nuevoLibro();
  const porMes = r.periodo === 'ANIO';
  const promedio = r.unidadesVendidas ? r.importeTotal / r.unidadesVendidas : 0;

  const resumen = libro.addWorksheet('Resumen', { properties: { tabColor: { argb: argb(DORADO) } } });
  let fila = tituloHoja(resumen, 2, ctx, ctx.titulo);
  tablaHoja(resumen, fila, [{ titulo: 'Indicador', ancho: 34 }, { titulo: 'Valor', ancho: 22, formato: FORMATO_ENTERO }], [
    ['Motos vendidas', r.unidadesVendidas], ['Importe vendido', r.importeTotal],
    ['Precio promedio', promedio], ['Motos en stock (hoy)', r.stock.reduce((s, x) => s + x.total, 0)]]);
  // Importe y precio promedio en soles.
  resumen.getRow(fila + 2).getCell(2).numFmt = FORMATO_SOLES;
  resumen.getRow(fila + 3).getCell(2).numFmt = FORMATO_SOLES;
  resumen.autoFilter = undefined;

  const serie = libro.addWorksheet(porMes ? 'Ventas por mes' : 'Ventas por día');
  fila = tituloHoja(serie, 2, ctx, porMes ? 'Motos vendidas por mes' : 'Motos vendidas por día');
  tablaHoja(serie, fila, [{ titulo: porMes ? 'Mes' : 'Día', ancho: 18 }, { titulo: 'Motos vendidas', ancho: 18, formato: FORMATO_ENTERO }],
    r.serie.map(p => [porMes ? etiquetaPunto(p.fecha, true) : fechaCorta(p.fecha), p.cantidad]), ['Total', r.unidadesVendidas]);

  const tiendas = libro.addWorksheet('Por tienda');
  fila = tituloHoja(tiendas, 3, ctx, 'Ventas por tienda');
  tablaHoja(tiendas, fila, [{ titulo: 'Tienda', ancho: 32 }, { titulo: 'Motos', ancho: 12, formato: FORMATO_ENTERO }, { titulo: 'Importe', ancho: 18, formato: FORMATO_SOLES }],
    r.porTienda.map(t => [t.tienda, t.cantidad, t.importe]), ['Total', r.unidadesVendidas, r.importeTotal]);

  const modelos = libro.addWorksheet('Modelos');
  fila = tituloHoja(modelos, 5, ctx, 'Modelos más y menos vendidos');
  tablaHoja(modelos, fila, [{ titulo: 'Lista', ancho: 16 }, { titulo: 'Marca', ancho: 18 }, { titulo: 'Modelo', ancho: 26 }, { titulo: 'Motos', ancho: 10, formato: FORMATO_ENTERO }, { titulo: 'Importe', ancho: 18, formato: FORMATO_SOLES }],
    [...r.masVendidos.map(m => ['Más vendidos', m.marca, m.modelo, m.cantidad, m.importe]), ...r.menosVendidos.map(m => ['Menos vendidos', m.marca, m.modelo, m.cantidad, m.importe])]);

  const stock = libro.addWorksheet('Stock por modelo');
  fila = tituloHoja(stock, 7, ctx, 'Stock actual por modelo');
  tablaHoja(stock, fila, [{ titulo: 'Marca', ancho: 18 }, { titulo: 'Modelo', ancho: 26 }, { titulo: 'En almacén', ancho: 13, formato: FORMATO_ENTERO }, { titulo: 'En tienda', ancho: 13, formato: FORMATO_ENTERO }, { titulo: 'En camino', ancho: 13, formato: FORMATO_ENTERO }, { titulo: 'Otras sedes', ancho: 13, formato: FORMATO_ENTERO }, { titulo: 'Total', ancho: 11, formato: FORMATO_ENTERO }],
    r.stock.map(s => [s.marca, s.modelo, s.enAlmacen, s.enTienda, s.enCamino, s.otrasSedes ?? 0, s.total]));

  const sedes = libro.addWorksheet('Stock por sede');
  const porSede = r.porSede ?? [];
  fila = tituloHoja(sedes, 4, ctx, 'Stock por sede (motos sin vender)');
  tablaHoja(sedes, fila, [{ titulo: 'Sede', ancho: 32 }, { titulo: 'Tipo', ancho: 14 }, { titulo: 'En la sede', ancho: 13, formato: FORMATO_ENTERO }, { titulo: 'En camino hacia ella', ancho: 20, formato: FORMATO_ENTERO }],
    porSede.map(s => [s.sede, tipoSede(s.tipo), s.enSede, s.llegando]),
    ['Total', '', porSede.reduce((t, s) => t + s.enSede, 0), porSede.reduce((t, s) => t + s.llegando, 0)]);
  return libro;
}

/** Libro de Excel de Rotación y stock: tabla completa con colores por nivel, filtro y encabezado fijo. */
export async function excelRotacion(r: ReporteRotacion, modelos: ModeloRotacion[], ctx: Contexto): Promise<Workbook> {
  const libro = await nuevoLibro();
  const empresa = !r.tienda;
  const hoja = libro.addWorksheet('Rotación y stock', { properties: { tabColor: { argb: argb(DORADO) } } });
  const titulos = encabezadosRotacion(r.dias, empresa);
  const fila = tituloHoja(hoja, titulos.length, ctx, ctx.titulo);
  const o = empresa ? 1 : 0; // columna «Otras sedes»
  const anchos = empresa ? [16, 24, 12, 15, 12, 11, 11, 11, 12, 10, 10, 10, 34] : [16, 24, 12, 15, 12, 11, 11, 11, 10, 10, 10];
  const columnas: Columna[] = titulos.map((titulo, i) => ({
    titulo, ancho: anchos[i], centro: i === 2,
    formato: i >= 3 && i <= 10 + o ? (i === 4 ? '#,##0.0' : FORMATO_ENTERO) : undefined
  }));
  tablaHoja(hoja, fila, columnas, filasRotacion(modelos, empresa));
  modelos.forEach((m, i) => {
    const f = hoja.getRow(fila + 1 + i);
    const nivel = COLOR_ROTACION[m.rotacion];
    const celda: Cell = f.getCell(3);
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(nivel.fondo) } };
    celda.font = { name: 'Calibri', size: 11, bold: true, color: { argb: argb(nivel.texto) } };
    if (m.faltante > 0) f.getCell(11 + o).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFB91C1C' } };
    if (m.sinStockEnTienda) f.getCell(6).font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF925C09' } };
    f.getCell(9 + o).font = { name: 'Calibri', size: 11, bold: true, color: { argb: argb(TEXTO) } };
  });
  const nota = hoja.getRow(fila + modelos.length + 2).getCell(1);
  nota.value = 'Mínimo: lo que se vende en un mes. Faltan: mínimo menos el stock disponible.';
  nota.font = { name: 'Calibri', size: 9, italic: true, color: { argb: argb(GRIS) } };

  const resumen = libro.addWorksheet('Resumen');
  const filaResumen = tituloHoja(resumen, 2, ctx, 'Resumen de rotación');
  const s = r.resumen;
  tablaHoja(resumen, filaResumen, [{ titulo: 'Nivel', ancho: 28 }, { titulo: 'Modelos', ancho: 14, formato: FORMATO_ENTERO }], [
    ['Alta rotación', s.alta], ['Media rotación', s.media], ['Baja rotación', s.baja], ['Sin ventas', s.sinVentas],
    ['Por reponer (faltan unidades)', s.conFaltante], ['Alta rotación sin stock en tienda', s.alertasTienda]]);
  return libro;
}

/** Genera y descarga un PDF. */
export async function descargarPdf(doc: jsPDF, nombre: string): Promise<void> { doc.save(nombre); }
/** Genera y descarga un Excel. */
export async function descargarExcel(libro: Workbook, nombre: string): Promise<void> { await bajarLibro(libro, nombre); }

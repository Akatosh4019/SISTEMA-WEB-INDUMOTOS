/** Exportar tablas a CSV que Excel y Google Sheets abren directamente (separador ";" y UTF-8 con BOM). */
export type Celda = string | number | null | undefined;

/**
 * Evita la "inyección de fórmulas": una celda que empieza con = + - @ (o tabulación/retorno)
 * se ejecutaría como fórmula al abrir el archivo en Excel. Se antepone un apóstrofo.
 */
export function celdaSegura(valor: Celda): string {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'number') return String(valor).replace('.', ',');
  const texto = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[";\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

export function aCsv(filas: Celda[][]): string {
  return '﻿' + filas.map(f => f.map(celdaSegura).join(';')).join('\r\n');
}

export function descargarCsv(nombre: string, filas: Celda[][]): void {
  const url = URL.createObjectURL(new Blob([aCsv(filas)], { type: 'text/csv;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url; enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

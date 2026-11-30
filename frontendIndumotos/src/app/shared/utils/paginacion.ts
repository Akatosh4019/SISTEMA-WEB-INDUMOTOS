/** Páginas a mostrar en el paginador (hasta 5 alrededor de la actual). */
export function paginasVisibles(total: number, actual: number): number[] {
  const inicio = Math.max(0, Math.min(actual - 2, total - 5));
  return Array.from({ length: Math.max(0, Math.min(5, total - inicio)) }, (_, i) => inicio + i);
}

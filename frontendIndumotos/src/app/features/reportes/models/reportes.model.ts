/** Capa de modelos de reportes: contratos que intercambia con la API. */
export type Periodo = 'SEMANA' | 'MES' | 'ANIO';
/** Pestañas de Reportes; la elegida queda en la dirección (?vista=rotacion). */
export type VistaReporte = 'ventas' | 'rotacion';
export interface ModeloVendido { marca: string; modelo: string; cantidad: number; importe: number; }
export interface TiendaVentas { tienda: string; cantidad: number; importe: number; }
export interface Punto { fecha: string; cantidad: number; }
export interface StockModelo { marca: string; modelo: string; total: number; enAlmacen: number; enTienda: number; enCamino: number; }
export interface Reporte {
  periodo: Periodo; desde: string; hasta: string; unidadesVendidas: number; importeTotal: number;
  masVendidos: ModeloVendido[]; menosVendidos: ModeloVendido[]; porTienda: TiendaVentas[]; serie: Punto[]; stock: StockModelo[];
}
/** Una barra del gráfico, ya posicionada en el lienzo SVG. */
export interface Barra { x: number; y: number; ancho: number; alto: number; centro: number; punto: Punto; etiqueta: string; d: string; }

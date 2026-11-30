export type Periodo = 'SEMANA' | 'MES' | 'ANIO';
/** Pestañas de Reportes; la elegida queda en la dirección (?vista=rotacion). */
export type VistaReporte = 'ventas' | 'rotacion';
export interface ModeloVendido { marca: string; modelo: string; cantidad: number; importe: number; }
export interface TiendaVentas { tienda: string; cantidad: number; importe: number; }
export interface Punto { fecha: string; cantidad: number; }
/** otrasSedes: taller, despacho u otra sede (o sin ubicación confirmada), para que las columnas sumen el total. */
export interface StockModelo { marca: string; modelo: string; total: number; enAlmacen: number; enTienda: number; enCamino: number; otrasSedes: number; }
/** Motos sin vender en cada sede y las que van en camino hacia ella. tipo: ALMACEN, TIENDA, TALLER, DESPACHO o '-'. */
export interface StockSede { sede: string; tipo: string; enSede: number; llegando: number; }
export interface Reporte {
  periodo: Periodo; desde: string; hasta: string; unidadesVendidas: number; importeTotal: number;
  masVendidos: ModeloVendido[]; menosVendidos: ModeloVendido[]; porTienda: TiendaVentas[]; serie: Punto[]; stock: StockModelo[]; porSede?: StockSede[];
}

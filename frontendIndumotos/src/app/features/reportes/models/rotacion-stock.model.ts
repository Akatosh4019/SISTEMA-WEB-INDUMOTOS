/** Capa de modelos de rotacion-stock: contratos que intercambia con la API. */
export type Rotacion = 'ALTA' | 'MEDIA' | 'BAJA' | 'SIN_VENTAS';
export interface ModeloRotacion {
  marca: string; modelo: string; rotacion: Rotacion; vendidas: number; ventaMensual: number;
  enAlmacen: number; enTienda: number; enCamino: number; stock: number; minimoSugerido: number; faltante: number;
  sinStockEnTienda: boolean;
  /** Tiendas donde falta un modelo de alta rotación (sin unidades ni envíos en camino). */
  tiendasSinStock: string[];
}
export interface TiendaReporte { id: number; nombre: string; }
export interface ReporteRotacion {
  dias: number; desde: string; hasta: string; criterio: string;
  /** null = toda la empresa. */
  tienda: TiendaReporte | null; tiendas: TiendaReporte[];
  resumen: { alta: number; media: number; baja: number; sinVentas: number; alertasTienda: number; conFaltante: number };
  modelos: ModeloRotacion[];
}

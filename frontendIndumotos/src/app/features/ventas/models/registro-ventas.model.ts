export interface AdjuntoVenta {id:number;nombre:string;tipo:string;tamano:number;}
export interface DatosVenta {
  gar:string; observacion:string; estadoComprobante:string; comprobanteActual:string;
  fecha:string; cliente:string; precio:number|null; formaPago:string; detalle:string;
  telefono:string; vendedor:string; estadoMoto:string; regalos:string; estadoTramite:string;
}
export interface UnidadVenta {marca:string;modelo:string;color:string;chasis:string;motor:string;dua:string;itemDua:string;}
export interface RegistroVenta {id:number;motocicletaId:number;solicitudId:number|null;ventaId:number|null;registrador:string;tienda:string;datos:DatosVenta;moto:UnidadVenta;creadoEn:string;actualizadoEn:string;}
export interface PaginaVentas {items:RegistroVenta[];pagina:number;totalElementos:number;}
export interface EntradaVenta {claveGuardado:string;motocicletaId:number;solicitudId:number|null;tiendaId:number|null;datos:DatosVenta;pagoVerificado:boolean;}

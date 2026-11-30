import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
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
@Injectable({providedIn:'root'})
export class RegistroVentasService {
  private readonly http=inject(HttpClient);private readonly base='/api/v1/comercial/ventas';
  listar(buscar='',desde='',hasta='',pagina=0){return this.http.get<PaginaVentas>(this.base,{params:{buscar,desde,hasta,pagina}});}
  adjuntos(id:number){return this.http.get<AdjuntoVenta[]>(`${this.base}/${id}/adjuntos`);}
  archivo(registro:number,id:number){return this.http.get(`${this.base}/${registro}/adjuntos/${id}`,{responseType:'blob'});}
  guardar(id:number|null,entrada:EntradaVenta,archivos:File[]=[],conservar:number[]=[]){
    const body=new FormData();body.append('entrada',new Blob([JSON.stringify(entrada)],{type:'application/json'}));
    body.append('conservar',new Blob([JSON.stringify(conservar)],{type:'application/json'}));
    archivos.forEach(f=>body.append('archivos',f,f.name));
    return id?this.http.put<RegistroVenta>(`${this.base}/${id}`,body):this.http.post<RegistroVenta>(this.base,body);
  }
}

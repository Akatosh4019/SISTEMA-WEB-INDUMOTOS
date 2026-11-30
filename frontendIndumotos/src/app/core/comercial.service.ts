import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
export interface MotoComercial { id:number; marca:string; modelo:string; color:string; chasis:string; numeroMotor:string; dua:string; itemDua:string; ubicacion:string|null; preparacion:string; disponibilidad:string; motivo:string; puedeSolicitar:boolean; solicitudPropiaActiva:boolean; armadoPendiente?:boolean; actualizadoEn:string|null; }
export interface PaginaComercial<T> {items:T[];pagina:number;totalElementos:number;}
export interface SolicitudVenta {id:number;motocicletaId:number;solicitante:string;responsable:string|null;estado:string;requiereArmado:boolean;observacion:string;creadaEn:string;actualizadaEn:string;vistaPor?:string|null;vistaEn?:string|null;moto:MotoComercial;}
export interface EventoVenta {estado:string;motivo:string;actor:string;fecha:string;}
export interface OpcionComercial {marca:string;modelo:string;color:string;}
export interface FiltrosComercial {marca:string;modelo:string;color:string;chasis:string;ubicacionId?:string;}
export const nombreEstado=(valor:string):string=>({EDITADA:'Editada',VISTA:'Vista',PENDIENTE:'Pendiente',EN_ATENCION:'En atención',CANCELACION_SOLICITADA:'Cancelación solicitada',CANCELADA:'Cancelada',RECHAZADA:'Rechazada',VENDIDA:'Vendida',EN_CAJA:'En caja',EN_ESPERA:'En espera',EN_ENSAMBLAJE:'En ensamblaje',ARMADA:'Armada',SIN_CONFIRMAR:'Sin confirmar',DISPONIBLE:'Disponible',ASIGNADA:'Comprometida',BLOQUEADA:'Bloqueada',EN_REVISION:'En revisión',EN_TRANSITO:'En tránsito',SIN_UBICACION:'Sin ubicación confirmada'}[valor]??valor);
export function datosMoto(m:MotoComercial):string {return `Marca: ${m.marca}\nModelo: ${m.modelo}\nColor: ${m.color}\nChasis: ${m.chasis}\nMotor: ${m.numeroMotor}\nDUA: ${m.dua}\nÍtem DUA: ${m.itemDua}`;}
@Injectable({providedIn:'root'})
export class ComercialService {
 private readonly http=inject(HttpClient); private readonly base='/api/v1/comercial';
 mecanicos(){return this.http.get<{id:number;nombre:string}[]>(this.base+'/mecanicos');}
 pedirArmado(motocicletaId:number,mecanicoId:number,observacion:string){return this.http.post<{id:number;mecanico:string;estado:string}>(this.base+'/armados',{motocicletaId,mecanicoId,observacion});}
 moto(id:number){return this.http.get<MotoComercial>(`${this.base}/motos/${id}`);}
 vista(id:number){return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/vista`,{});}
 ubicaciones(){return this.http.get<{id:number;nombre:string}[]>(this.base+'/ubicaciones');}
 editar(id:number,datos:{requiereArmado:boolean;observacion:string;motivo:string;actualizadaEn:string}){return this.http.put<SolicitudVenta>(`${this.base}/solicitudes/${id}`,datos);}
 opciones(){return this.http.get<OpcionComercial[]>(this.base+'/opciones');}
 buscar(f:FiltrosComercial,pagina=0){const {ubicacionId,...filtros}=f;return this.http.get<PaginaComercial<MotoComercial>>(this.base+'/motos',{params:new HttpParams({fromObject:{...filtros,...(ubicacionId?{ubicacionId}:{}),pagina}})});}
 crear(motocicletaId:number,requiereArmado:boolean,observacion:string){return this.http.post<SolicitudVenta>(this.base+'/solicitudes',{motocicletaId,requiereArmado,observacion});}
 listar(vista:string,estado:string,pagina=0){return this.http.get<PaginaComercial<SolicitudVenta>>(this.base+'/solicitudes',{params:{vista,estado,pagina}});}
 detalle(id:number){return this.http.get<SolicitudVenta>(`${this.base}/solicitudes/${id}`);}
 historial(id:number){return this.http.get<EventoVenta[]>(`${this.base}/solicitudes/${id}/historial`);}
 cambiar(id:number,ruta:string,datos:object){return this.http.post<SolicitudVenta>(`${this.base}/solicitudes/${id}/${ruta}`,datos);}
}

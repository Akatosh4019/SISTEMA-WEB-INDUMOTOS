import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AdjuntoVenta, EntradaVenta, PaginaVentas, RegistroVenta } from '../models/registro-ventas.model';
export type { AdjuntoVenta, EntradaVenta, PaginaVentas, RegistroVenta, DatosVenta } from '../models/registro-ventas.model';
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

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EventoArmado, Pedido } from '../models/ensamblaje.model';

@Injectable({ providedIn: 'root' })
export class EnsamblajeApi {
  private readonly http = inject(HttpClient);
  private readonly base = '/api/v1/ensamblaje';

  mecanicos() { return this.http.get<string[]>(this.base + '/mecanicos'); }
  listar() { return this.http.get<Pedido[]>(this.base); }
  crear(datos: { motocicletaId: number; mecanico: string; observacion: string; reposicionId: number | null }) {
    return this.http.post<Pedido>(this.base, datos);
  }
  editar(id:number,cambio:{motocicletaId?:number;mecanico:string;observacion:string;motivo:string;estadoEsperado:string;actualizadoEn:string}){return this.http.put<Pedido>(`${this.base}/${id}`,cambio);}
  anular(id:number,cambio:{motivo:string;estadoEsperado:string;actualizadoEn:string}){return this.http.post<Pedido>(`${this.base}/${id}/anular`,cambio);}
  ver(id: number) { return this.http.post<Pedido>(`${this.base}/${id}/vista`, {}); }
  historial(id: number) { return this.http.get<EventoArmado[]>(`${this.base}/${id}/historial`); }
  avanzar(id: number, cambio: { estado: string; estadoEsperado: string; actualizadoEn: string; confirmarTerminada: boolean; motivo: string }) {
    return this.http.post<void>(`${this.base}/${id}/avance`, cambio);
  }
}

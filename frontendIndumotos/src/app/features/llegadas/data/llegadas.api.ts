import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  DetalleLlegada,
  EventoGuia,
  GuiaImagen,
  GuiaPapelera,
  Llegada,
  PaginaLlegadas,
  RetiroHistorico,
} from '../models/llegadas.model';

/** Capa de datos de llegadas: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class LlegadasApi {
  private readonly http = inject(HttpClient);

  llegada(id: number) {
    return this.http.get<Llegada>(`/api/v1/llegadas/${id}`);
  }
  registrar(datos: FormData) {
    return this.http.post<Llegada>('/api/v1/llegadas/con-guia', datos);
  }
  detalle(id: number) {
    return this.http.get<DetalleLlegada>(`/api/v1/llegadas/${id}/detalle`);
  }
  fotos(id: number) {
    return this.http.get<GuiaImagen[]>(`/api/v1/llegadas/${id}/guias`);
  }
  foto(id: number, imagenId: number) {
    return this.http.get(`/api/v1/llegadas/${id}/guias/${imagenId}`, { responseType: 'blob' });
  }
  historial(id: number) {
    return this.http.get<EventoGuia[]>(`/api/v1/llegadas/${id}/historial`);
  }
  papelera() {
    return this.http.get<GuiaPapelera[]>('/api/v1/llegadas/papelera');
  }
  retiros(pagina: number) {
    return this.http.get<RetiroHistorico[]>('/api/v1/llegadas/retiros', { params: { pagina } });
  }
  retirar(id: number, motivo: string) {
    return this.http.delete(`/api/v1/llegadas/${id}`, { body: { motivo } });
  }
  restaurar(id: number) {
    return this.http.post(`/api/v1/llegadas/${id}/restaurar`, {});
  }
  reemplazarFotos(id: number, datos: FormData) {
    return this.http.put(`/api/v1/llegadas/${id}/guias`, datos);
  }
  listar(filtros: Record<string, string | number>) {
    return this.http.get<PaginaLlegadas>('/api/v1/llegadas/pagina', { params: filtros });
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Opcion, PaginaApi, Sede, UnidadApi } from '../models/inventario.model';

/** Capa de datos de inventario: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class InventarioApi {
  private readonly http = inject(HttpClient);

  sedes() {
    return this.http.get<Sede[]>('/api/v1/ubicaciones');
  }
  opciones() {
    return this.http.get<Opcion[]>('/api/v1/comercial/opciones');
  }
  guia(id: number | string) {
    return this.http.get<{ id: number; numeroGuia: string }>(`/api/v1/llegadas/${id}`);
  }
  guiasPendientes() {
    return this.http.get<{ totalElementos: number }>('/api/v1/llegadas/pagina', {
      params: { estado: 'PENDIENTE', pagina: 0 },
    });
  }
  diferenciasPendientes() {
    return this.http.get<{ totalElementos: number }>('/api/v1/diferencias', {
      params: { estado: 'PENDIENTE', pagina: 0 },
    });
  }
  motos(params: HttpParams) {
    return this.http.get<PaginaApi>('/api/v1/motocicletas', { params });
  }
  disponibilidad(chasis: string, pagina: number) {
    return this.http.get<{ items: UnidadApi[]; pagina: number; totalElementos: number }>(
      '/api/v1/disponibilidad',
      { params: { chasis, pagina } },
    );
  }
}

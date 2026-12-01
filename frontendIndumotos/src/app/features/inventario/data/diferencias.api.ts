import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Pagina } from '../models/diferencias.model';

/** Capa de datos de diferencias: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class DiferenciasApi {
  private readonly http = inject(HttpClient);

  listar(estado: string, pagina: number) {
    return this.http.get<Pagina>('/api/v1/diferencias', { params: { estado, pagina } });
  }
  resolver(id: number, datos: { valorCorregido: string; fuente: string; resolucion: string }) {
    return this.http.post(`/api/v1/diferencias/${id}/resolucion`, datos);
  }
}

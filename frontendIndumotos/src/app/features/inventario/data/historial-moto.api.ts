import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Historial } from '../models/historial-moto.model';

/** Capa de datos de historial-moto: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class HistorialMotoApi {
  private readonly http = inject(HttpClient);

  historial(id: number, params: HttpParams | Record<string, string | number>) {
    return this.http.get<Historial>(`/api/v1/motocicletas/${id}/historial-integral`, { params });
  }
}

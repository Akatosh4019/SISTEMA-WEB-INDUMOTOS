import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ReporteRotacion } from '../models/rotacion-stock.model';

/** Capa de datos de rotacion-stock: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class RotacionStockApi {
  private readonly http = inject(HttpClient);

  rotacion(params: HttpParams | Record<string, string | number>) { return this.http.get<ReporteRotacion>('/api/v1/reportes/rotacion', { params }); }
}

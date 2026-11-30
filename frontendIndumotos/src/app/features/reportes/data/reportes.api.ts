import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Reporte } from '../models/reportes.model';

/** Capa de datos de reportes: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class ReportesApi {
  private readonly http = inject(HttpClient);

  ventas(periodo: string) { return this.http.get<Reporte>('/api/v1/reportes/ventas', { params: { periodo } }); }
}

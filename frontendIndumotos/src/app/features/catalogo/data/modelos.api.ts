import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Combinacion, CombinacionEstado } from '../models/modelos.model';
import { ModeloResumen, TipoMoto } from '../models/catalogo.model';

/** Capa de datos de modelos: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class ModelosApi {
  private readonly http = inject(HttpClient);

  modelos() { return this.http.get<ModeloResumen[]>('/api/v1/catalogo-modelos'); }
  combinaciones() { return this.http.get<CombinacionEstado[]>('/api/v1/catalogo-motocicletas'); }
  tipos() { return this.http.get<TipoMoto[]>('/api/v1/catalogo-tipos', { params: { incluirInactivos: true } }); }
  imagen(id: number) { return this.http.get(`/api/v1/catalogo-modelos/${id}/imagen`, { responseType: 'blob' }); }
  cambiarEstadoCombinacion(id: number, activo: boolean) { return this.http.put<CombinacionEstado>(`/api/v1/catalogo-motocicletas/${id}/estado`, { activo }); }
  crearCombinacion(cuerpo: unknown) { return this.http.post<Combinacion>('/api/v1/catalogo-motocicletas', cuerpo); }
  cambiarColor(id: number, color: string, colorHex: string | null) { return this.http.put(`/api/v1/catalogo-modelos/${id}/colores`, { color, colorHex }); }
}

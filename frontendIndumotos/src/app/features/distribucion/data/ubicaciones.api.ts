import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Sede } from '../models/ubicaciones.model';

/** Capa de datos de ubicaciones: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class UbicacionesApi {
  private readonly http = inject(HttpClient);

  listar(todas: boolean) { return this.http.get<Sede[]>(todas ? '/api/v1/ubicaciones?todas=true' : '/api/v1/ubicaciones'); }
  editar(id: number, datos: unknown) { return this.http.put<Sede>(`/api/v1/ubicaciones/${id}`, datos); }
  crear(datos: unknown) { return this.http.post<Sede>('/api/v1/ubicaciones', datos); }
  cambiarEstado(id: number, activo: boolean) { return this.http.put<Sede>(`/api/v1/ubicaciones/${id}/estado`, { activo }); }
}

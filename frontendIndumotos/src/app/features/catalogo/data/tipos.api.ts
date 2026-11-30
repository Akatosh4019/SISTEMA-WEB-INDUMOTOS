import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { TipoMoto } from '../models/catalogo.model';

/** Capa de datos de tipos: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class TiposApi {
  private readonly http = inject(HttpClient);

  actualizar(id: number, cuerpo: unknown) { return this.http.put<TipoMoto>(`/api/v1/catalogo-tipos/${id}`, cuerpo); }
  crear(cuerpo: unknown) { return this.http.post<TipoMoto>('/api/v1/catalogo-tipos', cuerpo); }
}

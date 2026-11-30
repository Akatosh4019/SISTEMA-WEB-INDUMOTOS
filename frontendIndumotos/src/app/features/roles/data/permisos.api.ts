import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Detalle, Rol } from '../models/permisos.model';

/** Capa de datos de permisos: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class PermisosApi {
  private readonly http = inject(HttpClient);

  roles() { return this.http.get<Rol[]>('/api/v1/roles'); }
  detalle(codigo: string) { return this.http.get<Detalle>(`/api/v1/roles/${codigo}`); }
  guardarPermisos(codigo: string, codigos: string[]) { return this.http.put<Detalle>(`/api/v1/roles/${codigo}/permisos`, { codigos }); }
  eliminar(codigo: string) { return this.http.delete(`/api/v1/roles/${codigo}`); }
  editar(codigo: string, datos: unknown) { return this.http.put<Rol>(`/api/v1/roles/${codigo}`, datos); }
  crear(datos: unknown) { return this.http.post<Rol>('/api/v1/roles', datos); }
}

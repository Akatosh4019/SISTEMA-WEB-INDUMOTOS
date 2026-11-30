import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { DatosTrabajador, Perfil } from '../models/perfil-modal.model';

/** Capa de datos de perfil-modal: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class PerfilModalApi {
  private readonly http = inject(HttpClient);

  cerrarOtrasSesiones() { return this.http.post<{ cerradas: number }>('/api/v1/auth/perfil/cerrar-otras-sesiones', {}); }
  perfil() { return this.http.get<Perfil>('/api/v1/auth/perfil'); }
  datos(id: number) { return this.http.get<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`); }
  guardarDatos(id: number, datos: unknown) { return this.http.put<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`, datos); }
  cambiarTelefono(telefono: string | null) { return this.http.put<Perfil>('/api/v1/auth/perfil/telefono', { telefono }); }
  cambiarClave(claveActual: string, claveNueva: string) { return this.http.put<void>('/api/v1/auth/perfil/clave', { claveActual, claveNueva }); }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Aprobacion, DatosTrabajador, DetalleCuenta, EventoClave, EventoEstado, PaginaCuentas, PersonaDni, RolAsignable, SedeAsignada, SolicitudAcceso, Tienda, UsuarioCreado } from '../models/usuarios.model';

/** Capa de datos de usuarios: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class UsuariosApi {
  disponibilidad(nombreUsuario: string) {
    return this.http.get<{ nombreUsuario: string; disponible: boolean }>('/api/v1/usuarios/disponibilidad', {
      params: { nombreUsuario }
    });
  }
  private readonly http = inject(HttpClient);

  roles() { return this.http.get<RolAsignable[]>('/api/v1/usuarios/roles'); }
  sedes() { return this.http.get<Tienda[]>('/api/v1/ubicaciones'); }
  listar(params: HttpParams) { return this.http.get<PaginaCuentas>('/api/v1/usuarios', { params }); }
  consultarDni(dni: string) { return this.http.get<PersonaDni>(`/api/v1/consulta-dni/${dni}`); }
  crear(datos: unknown) { return this.http.post<UsuarioCreado>('/api/v1/usuarios', datos); }
  cuenta(id: number) { return this.http.get<DetalleCuenta>(`/api/v1/usuarios/${id}`); }
  historialClave(id: number) { return this.http.get<EventoClave[]>(`/api/v1/usuarios/${id}/clave/historial`); }
  datos(id: number) { return this.http.get<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`); }
  sedesDe(id: number) { return this.http.get<SedeAsignada[]>(`/api/v1/usuarios/${id}/sedes`); }
  guardarSedes(id: number, sedes: number[], principalId: number | null) { return this.http.put<SedeAsignada[]>(`/api/v1/usuarios/${id}/sedes`, { sedes, principalId }); }
  historialEstado(id: number) { return this.http.get<EventoEstado[]>(`/api/v1/usuarios/${id}/estado/historial`); }
  guardarDatos(id: number, datos: unknown) { return this.http.put(`/api/v1/usuarios/${id}/datos`, datos); }
  asignarTienda(id: number, tiendaId: number | null) { return this.http.put(`/api/v1/usuarios/${id}/tienda`, { tiendaId }); }
  cambiarEstado(id: number, estado: string, motivo: string) { return this.http.put<DetalleCuenta>(`/api/v1/usuarios/${id}/estado`, { estado, motivo }); }
  solicitudesAcceso() { return this.http.get<SolicitudAcceso[]>('/api/v1/solicitudes-acceso'); }
  aprobarAcceso(id: number) { return this.http.post<Aprobacion>(`/api/v1/solicitudes-acceso/${id}/aprobar`, {}); }
  rechazarAcceso(id: number) { return this.http.post(`/api/v1/solicitudes-acceso/${id}/rechazar`, {}); }
  asignarClave(id: number, clave: string) { return this.http.put(`/api/v1/usuarios/${id}/clave`, { clave }); }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Edicion, EnvioReposicion, Evento, Linea, OpcionMotocicleta, Sede, Solicitud } from '../models/solicitudes.model';

/** Capa de datos de solicitudes: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class SolicitudesApi {
  private readonly http = inject(HttpClient);

  guardarBorrador(contenido: { destinoId: number | null; observacion: string; lineas: Linea[] }) { return this.http.put('/api/v1/solicitudes/borrador', contenido); }
  borrador() { return this.http.get<{ contenido?: { destinoId?: number; observacion?: string; lineas?: Linea[] } }>('/api/v1/solicitudes/borrador'); }
  listar(params: HttpParams) { return this.http.get<Solicitud[]>('/api/v1/solicitudes', { params, observe: 'response' }); }
  editar(id: number, datos: unknown) { return this.http.put<Solicitud>(`/api/v1/solicitudes/${id}`, datos); }
  crear(datos: unknown) { return this.http.post<Solicitud>('/api/v1/solicitudes', datos); }
  borrarBorrador() { return this.http.delete('/api/v1/solicitudes/borrador'); }
  seguimiento(id: number) { return this.http.get<Evento[]>(`/api/v1/solicitudes/${id}/seguimiento`); }
  ediciones(id: number) { return this.http.get<Edicion[]>(`/api/v1/solicitudes/${id}/ediciones`); }
  anular(id: number, motivo: string) { return this.http.post(`/api/v1/solicitudes/${id}/anulacion`, { motivo }); }
  opciones() { return this.http.get<OpcionMotocicleta[]>('/api/v1/solicitudes/opciones-motocicleta'); }
  envios() { return this.http.get<EnvioReposicion[]>('/api/v1/ensamblaje/reposiciones'); }
  enviarAlmacen(id: number) { return this.http.post<void>(`/api/v1/ensamblaje/reposiciones/${id}/enviar`, {}); }
  sedes() { return this.http.get<Sede[]>('/api/v1/ubicaciones'); }
}

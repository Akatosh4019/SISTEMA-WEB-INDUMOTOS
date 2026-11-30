import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Candidata, Envio, Evento, Moto, Recorrido, Sede, Solicitud, Unidad } from '../models/seguimiento.model';

/** Capa de datos de seguimiento: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class SeguimientoApi {
  private readonly http = inject(HttpClient);

  buscarMotos(chasis: string) { return this.http.get<Moto[]>('/api/v1/motocicletas/recorridos', { params: { chasis } }); }
  recorrido(id: number) { return this.http.get<Recorrido>(`/api/v1/motocicletas/${id}/recorrido`); }
  sedes() { return this.http.get<Sede[]>('/api/v1/ubicaciones'); }
  moverMoto(id: number, ruta: string, destinoId: number | null) { return this.http.post(`/api/v1/motocicletas/${id}/${ruta}`, { destinoId }); }
  solicitudes(pagina: number) { return this.http.get<Solicitud[]>('/api/v1/solicitudes', { params: { pagina, tamano: 20 } }); }
  solicitud(id: number) { return this.http.get<Solicitud>(`/api/v1/solicitudes/${id}`); }
  seguimiento(id: number) { return this.http.get<Evento[]>(`/api/v1/solicitudes/${id}/seguimiento`); }
  envios(id: number) { return this.http.get<Envio[]>(`/api/v1/solicitudes/${id}/envios`); }
  despachar(id: number) { return this.http.post<Envio[]>(`/api/v1/solicitudes/${id}/envios/despacho`, {}); }
  recibir(id: number, motocicletaId: number) { return this.http.post<Envio[]>(`/api/v1/solicitudes/${id}/envios/recepcion`, { motocicletaId }); }
  anular(id: number, motivo: string) { return this.http.post(`/api/v1/solicitudes/${id}/anulacion`, { motivo }); }
  retirarUnidad(id: number, linea: number, asociacion: number, motivo: string) { return this.http.request('DELETE', `/api/v1/solicitudes/${id}/lineas/${linea}/unidades/${asociacion}`, { body: { motivo } }); }
  unidades(id: number, linea: number) { return this.http.get<Unidad[]>(`/api/v1/solicitudes/${id}/lineas/${linea}/unidades`); }
  elegibles(chasis: string) { return this.http.get<Candidata[]>('/api/v1/motocicletas/elegibles', { params: { chasis } }); }
  asignarUnidad(id: number, linea: number, motocicletaId: number) { return this.http.post(`/api/v1/solicitudes/${id}/lineas/${linea}/unidades`, { motocicletaId }); }
  avanzar(id: number, estado: string, motivo: string | null) { return this.http.post(`/api/v1/solicitudes/${id}/seguimiento`, { estado, motivo }); }
}

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import {
  DetalleLlegada,
  EstadoRegistro,
  FotoGuia,
  LlegadaOpcion,
  OpcionMotocicleta,
  PaginaLlegadas,
  ResultadoOcr,
  Sede,
} from '../models/fichas.model';
import { ReferenciasMotocicletas } from '../../../core/data/referencias-motocicletas.api';

/** Capa de datos de fichas: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class FichasApi {
  private readonly http = inject(HttpClient);

  sedes() {
    return this.http.get<Sede[]>('/api/v1/ubicaciones');
  }
  llegada(id: number) {
    return this.http.get<LlegadaOpcion>(`/api/v1/llegadas/${id}`);
  }
  fotos(id: number) {
    return this.http.get<FotoGuia[]>(`/api/v1/llegadas/${id}/guias`);
  }
  foto(id: number, imagenId: number) {
    return this.http.get(`/api/v1/llegadas/${id}/guias/${imagenId}`, { responseType: 'blob' });
  }
  referencias() {
    return this.http.get<ReferenciasMotocicletas>('/api/v1/referencias-motocicletas');
  }
  combinaciones() {
    return this.http.get<OpcionMotocicleta[]>('/api/v1/catalogo-motocicletas');
  }
  pendientes(numeroGuia: string, pagina: number) {
    return this.http.get<PaginaLlegadas>('/api/v1/llegadas/pagina', {
      params: { numeroGuia, pagina, estado: 'PENDIENTE' },
    });
  }
  detalle(id: number) {
    return this.http.get<DetalleLlegada>(`/api/v1/llegadas/${id}/detalle`);
  }
  registro(id: number) {
    return this.http.get<EstadoRegistro>(`/api/v1/llegadas/${id}/registro`);
  }
  finalizar(id: number, almacenId: number | null) {
    return this.http.post<EstadoRegistro>(`/api/v1/llegadas/${id}/registro/finalizar`, {
      almacenId,
    });
  }
  sugerenciasOcr(id: number) {
    return this.http.get<ResultadoOcr>(`/api/v1/llegadas/${id}/sugerencias-ocr`);
  }
  guardarBorrador(id: number, posicion: number, datos: unknown, version?: string) {
    return this.http.put<EstadoRegistro>(
      `/api/v1/llegadas/${id}/registro/borradores/${posicion}`,
      datos,
      version ? { headers: { 'If-Match': version } } : {},
    );
  }
}

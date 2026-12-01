import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CambioCaracteristicas, Caracteristicas, Evento, Ficha, FichaAmpliada, Guia, Opcion, Unidad } from '../models/ficha-dialog.model';

/** Capa de datos de ficha-dialog: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class FichaDialogApi {
  private readonly http = inject(HttpClient);

  ficha(id: number) {
    return this.http.get<Ficha>(`/api/v1/motocicletas/${id}`);
  }
  guia(llegadaId: number) {
    return this.http.get<Guia>(`/api/v1/llegadas/${llegadaId}`);
  }
  disponibilidad(id: number) {
    return this.http.get<Unidad>(`/api/v1/motocicletas/${id}/disponibilidad`);
  }
  historialDisponibilidad(id: number) {
    return this.http.get<Evento[]>(`/api/v1/motocicletas/${id}/disponibilidad/historial`);
  }
  combinaciones() {
    return this.http.get<Opcion[]>('/api/v1/catalogo-motocicletas');
  }
  caracteristicas(id: number) { return this.http.get<Caracteristicas>(`/api/v1/motocicletas/${id}/ficha-ampliada`); }
  historialCaracteristicas(id: number) { return this.http.get<CambioCaracteristicas[]>(`/api/v1/motocicletas/${id}/ficha-ampliada/historial`); }
  foto(id: number, fotoId: number) { return this.http.get(`/api/v1/motocicletas/${id}/fotos/${fotoId}`, { responseType: 'blob' }); }
  adjuntarFoto(id: number, archivo: File) {
    const datos = new FormData(); datos.append('imagen', archivo);
    return this.http.post<Caracteristicas>(`/api/v1/motocicletas/${id}/fotos`, datos);
  }
  quitarFoto(id: number, fotoId: number) { return this.http.delete<Caracteristicas>(`/api/v1/motocicletas/${id}/fotos/${fotoId}`); }
  guardarCaracteristicas(id: number, datos: FichaAmpliada) { return this.http.put<Caracteristicas>(`/api/v1/motocicletas/${id}/ficha-ampliada`, datos); }
  editar(id: number, cambios: unknown) {
    return this.http.put<Ficha>(`/api/v1/motocicletas/${id}`, cambios);
  }
  cambiarDisponibilidad(id: number, estado: string, motivo: string) {
    return this.http.post<Unidad>(`/api/v1/motocicletas/${id}/disponibilidad`, { estado, motivo });
  }
  reportarDiferencia(datos: {
    motocicletaId: number;
    campo: string;
    valorObservado: string;
    descripcion: string;
  }) {
    return this.http.post('/api/v1/diferencias', datos);
  }
}

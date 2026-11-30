import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { FotoModelo, ModeloDetalle } from '../models/catalogo.model';

/** Capa de datos de modelo-editor: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class ModeloEditorApi {
  private readonly http = inject(HttpClient);

  detalle(id: number) { return this.http.get<ModeloDetalle>(`/api/v1/catalogo-modelos/${id}`); }
  imagen(id: number) { return this.http.get(`/api/v1/catalogo-modelos/${id}/imagen`, { responseType: 'blob' }); }
  foto(idModelo: number, idFoto: number) { return this.http.get(`/api/v1/catalogo-modelos/${idModelo}/fotos/${idFoto}`, { responseType: 'blob' }); }
  guardar(id: number, datos: unknown) { return this.http.put(`/api/v1/catalogo-modelos/${id}`, datos); }
  guardarFicha(id: number, ficha: unknown) { return this.http.put(`/api/v1/catalogo-modelos/${id}/ficha`, ficha); }
  cambiarEstadoCombinacion(id: number, activo: boolean) { return this.http.put<{ activo: boolean }>(`/api/v1/catalogo-motocicletas/${id}/estado`, { activo }); }
  cambiarColor(id: number, color: string, colorHex: string | null) { return this.http.put<ModeloDetalle>(`/api/v1/catalogo-modelos/${id}/colores`, { color, colorHex }); }
  subirFoto(id: number, datos: FormData) { return this.http.post<FotoModelo>(`/api/v1/catalogo-modelos/${id}/fotos`, datos); }
  ordenarFotos(id: number, ids: number[]) { return this.http.put<FotoModelo[]>(`/api/v1/catalogo-modelos/${id}/fotos/orden`, { ids }); }
  quitarFoto(id: number, idFoto: number) { return this.http.delete(`/api/v1/catalogo-modelos/${id}/fotos/${idFoto}`); }
}

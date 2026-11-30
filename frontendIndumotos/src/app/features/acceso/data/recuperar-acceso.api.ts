import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

/** Capa de datos de recuperar-acceso: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class RecuperarAccesoApi {
  private readonly http = inject(HttpClient);

  solicitar(usuario: string, documento: string) { return this.http.post<{ mensaje: string }>('/api/v1/auth/recuperacion/solicitar', { usuario, documento }); }
}

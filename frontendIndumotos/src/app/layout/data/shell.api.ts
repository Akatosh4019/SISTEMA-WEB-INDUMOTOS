import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

/** Capa de datos de shell: única que habla con la API; la pantalla no usa HttpClient. */
@Injectable({ providedIn: 'root' })
export class ShellApi {
  private readonly http = inject(HttpClient);

  perfil() { return this.http.get<{ debeCambiarClave?: boolean }>('/api/v1/auth/perfil'); }
}

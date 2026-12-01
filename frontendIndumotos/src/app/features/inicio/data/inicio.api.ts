import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
@Injectable({providedIn:'root'})
export class InicioApi {
 private readonly http=inject(HttpClient);
 perfil(){return this.http.get<{nombreCompleto:string;nombreUsuario:string}>('/api/v1/auth/perfil');}
}

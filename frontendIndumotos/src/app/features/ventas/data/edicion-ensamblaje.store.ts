import { Injectable, inject } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { Pedido } from '../models/ensamblaje.model';
import { MotoComercial } from '../models/comercial.model';
export interface BorradorEdicionArmado {pedido:Pedido;mecanico:string;observacion:string;motivo:string;moto:MotoComercial|null;guardadoEn:number;}
@Injectable({providedIn:'root'})
export class EdicionEnsamblajeStore {
 private readonly auth=inject(AuthService);
 private clave(){return 'indumotos_editar_armado_'+this.auth.access()?.usuarioId;}
 leer(id:number):BorradorEdicionArmado|null{
  if(!this.auth.can('VENTA_ATENDER'))return null;
  try{const d=JSON.parse(sessionStorage.getItem(this.clave())||'null') as BorradorEdicionArmado|null;
   return d&&d.pedido?.id===id&&Date.now()-d.guardadoEn<2*60*60*1000?d:null;
  }catch{return null;}
 }
 guardar(d:Omit<BorradorEdicionArmado,'guardadoEn'>){sessionStorage.setItem(this.clave(),JSON.stringify({...d,guardadoEn:Date.now()}));}
 elegir(id:number,moto:MotoComercial){const d=this.leer(id);if(!d)return false;this.guardar({...d,moto});return true;}
 limpiar(){sessionStorage.removeItem(this.clave());}
}

import { FocusDialogDirective } from '../core/focus-dialog.directive';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { apiError } from '../core/api-error';
import { ComercialService, SolicitudVenta, PaginaComercial, EventoVenta, datosMoto, nombreEstado } from '../core/comercial.service';
@Component({selector:'app-comercial-solicitudes',imports:[FormsModule,RouterLink,DatePipe,FocusDialogDirective],templateUrl:'./comercial-solicitudes.page.html',styleUrl:'./comercial.page.css'})
export class ComercialSolicitudesPage {
 readonly api=inject(ComercialService);readonly auth=inject(AuthService);private readonly destroy=inject(DestroyRef);private readonly http=inject(HttpClient);
 readonly resultado=signal<PaginaComercial<SolicitudVenta>|null>(null);readonly detalle=signal<SolicitudVenta|null>(null);readonly eventos=signal<EventoVenta[]>([]);
 readonly busy=signal(false);readonly guardando=signal(false);readonly error=signal('');readonly errorDetalle=signal('');readonly aviso=signal('');readonly actualizado=signal<Date|null>(null);
 readonly tiendas=signal<{id:number;nombre:string;tipo:string}[]>([]);readonly nombre=nombreEstado;
 vista='mis';estado='';accion='';motivo='';preparacion='EN_ESPERA';pago='';comprobante='';importe:number|null=null;tiendaId:number|null=null;
 constructor(){if(this.equipo())this.vista='equipo';this.cargar();interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(!this.guardando()&&!this.detalle())this.cargar(this.resultado()?.pagina??0,true);});
 if(this.auth.can('VENTAS_REGISTRAR')&&this.auth.access()?.rolCodigo==='ADMIN')this.http.get<{id:number;nombre:string;tipo:string}[]>('/api/v1/ubicaciones').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.tiendas.set(v.filter(x=>x.tipo==='TIENDA')),error:e=>this.error.set(apiError(e))});}
 equipo(){return this.auth.can('VENTA_ATENDER')||this.auth.can('PREPARACION_ACTUALIZAR');}
 cargar(pagina=0,silencioso=false){if(this.busy())return;this.busy.set(true);if(!silencioso)this.error.set('');this.api.listar(this.vista,this.estado,pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.resultado.set(v);this.busy.set(false);this.actualizado.set(new Date());},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 abrir(s:SolicitudVenta){this.detalle.set(s);this.accion='';this.errorDetalle.set('');this.eventos.set([]);
 const peticion=this.auth.can('VENTA_ATENDER')?this.api.vista(s.id):this.api.detalle(s.id);
 peticion.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{if(this.detalle()?.id!==s.id)return;this.detalle.set(v);this.cargar(this.resultado()?.pagina??0);this.api.historial(s.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:e=>{if(this.detalle()?.id===s.id)this.eventos.set(e);},error:e=>this.errorDetalle.set(apiError(e))});},error:e=>this.errorDetalle.set(apiError(e))});}
 @HostListener('document:keydown.escape') cerrar(){if(!this.guardando()){this.detalle.set(null);this.accion='';}}
 prepararAccion(a:string){this.accion=a;this.motivo='';this.errorDetalle.set('');}
 esMia(s:SolicitudVenta){return s.solicitante===this.auth.access()?.nombreUsuario;}
 activa(s:SolicitudVenta){return ['PENDIENTE','EN_ATENCION','CANCELACION_SOLICITADA'].includes(s.estado);}
 async copiar(s:SolicitudVenta){try{await navigator.clipboard.writeText(datosMoto(s.moto));this.aviso.set('Datos copiados.');}catch{this.errorDetalle.set('No se pudo copiar. Selecciona los datos del detalle.');}}
 confirmar(){const s=this.detalle();if(!s||this.guardando())return;
 let ruta='atencion';let datos:object={accion:this.accion,motivo:this.motivo.trim()};
 if(this.accion==='CANCELAR')ruta='cancelacion';
 else if(this.accion==='PREPARACION'){ruta='preparacion';datos={estado:this.preparacion,motivo:this.motivo.trim()};}
 else if(this.accion==='VENTA'){if(!this.pago.trim()||!this.comprobante.trim()||!this.importe||this.importe<=0){this.errorDetalle.set('Completa pago, comprobante e importe positivo.');return;}ruta='venta';datos={tiendaId:this.tiendaId,referenciaPago:this.pago.trim(),comprobante:this.comprobante.trim(),importe:this.importe};}
 if(this.accion!=='VENTA'&&!this.motivo.trim()){this.errorDetalle.set('Escribe un motivo antes de confirmar.');return;}
 this.guardando.set(true);this.api.cambiar(s.id,ruta,datos).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.guardando.set(false);this.abrir(v);this.aviso.set('Cambio guardado. Se conservó el historial.');this.cargar(this.resultado()?.pagina??0);},error:e=>{this.guardando.set(false);this.errorDetalle.set(apiError(e));}});}
}

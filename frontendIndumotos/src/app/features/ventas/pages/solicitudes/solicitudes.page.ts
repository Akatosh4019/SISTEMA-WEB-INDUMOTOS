import { FotoMotoComponent } from '../../components/foto-moto/foto-moto.component';
import { FocusDialogDirective } from '../../../../shared/directives/focus-dialog.directive';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { interval } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../../core/auth/auth.service';
import { apiError } from '../../../../core/http/api-error';
import { ComercialService, SolicitudVenta, PaginaComercial, EventoVenta, datosMoto, nombreEstado } from '../../data/comercial.api';
@Component({selector:'app-comercial-solicitudes',imports:[FotoMotoComponent,FormsModule,RouterLink,DatePipe,FocusDialogDirective],templateUrl:'./solicitudes.page.html',styleUrl:'../../comercial.page.css'})
export class SolicitudesVentaPage {
 readonly api=inject(ComercialService);readonly auth=inject(AuthService);private readonly destroy=inject(DestroyRef);
 readonly resultado=signal<PaginaComercial<SolicitudVenta>|null>(null);readonly detalle=signal<SolicitudVenta|null>(null);readonly eventos=signal<EventoVenta[]>([]);
 readonly busy=signal(false);readonly guardando=signal(false);readonly error=signal('');readonly errorDetalle=signal('');readonly aviso=signal('');readonly actualizado=signal<Date|null>(null);
 readonly nombre=nombreEstado;
 readonly operacion=signal<SolicitudVenta|null>(null);modoOperacion:'EDITAR'|'ANULAR'='EDITAR';edicionArmado=false;edicionObservacion='';edicionMotivo='';readonly errorOperacion=signal('');
 vista='mis';estado='';accion='';motivo='';
 /** Decisiones de Facturación sobre la solicitud; la venta se registra en Registro de ventas. */
 readonly acciones:Record<string,{nombre:string;ayuda:string;peligro:boolean}>={
  RECHAZAR:{nombre:'Rechazar solicitud',ayuda:'La moto sigue disponible para otros vendedores. El vendedor verá el motivo.',peligro:true},
  ACEPTAR_CANCELACION:{nombre:'Aceptar anulación',ayuda:'La solicitud queda cancelada a pedido del vendedor.',peligro:true},
  CONTINUAR:{nombre:'Continuar atención',ayuda:'Se descarta el pedido de anulación y la atención sigue.',peligro:false},
  CANCELAR:{nombre:'Anular solicitud',ayuda:'',peligro:true}};
 constructor(){if(this.equipo())this.vista='equipo';this.cargar();interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(!this.guardando()&&!this.detalle()&&!this.operacion())this.cargar(this.resultado()?.pagina??0,true);});}
 equipo(){return this.auth.can('VENTA_ATENDER');}
 cargar(pagina=0,silencioso=false){if(this.busy())return;this.busy.set(true);if(!silencioso)this.error.set('');this.api.listar(this.vista,this.estado,pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.resultado.set(v);this.busy.set(false);this.actualizado.set(new Date());},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 abrir(s:SolicitudVenta){this.detalle.set(s);this.accion='';this.errorDetalle.set('');this.eventos.set([]);
 const peticion=this.auth.can('VENTA_ATENDER')?this.api.vista(s.id):this.api.detalle(s.id);
 peticion.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{if(this.detalle()?.id!==s.id)return;this.detalle.set(v);this.cargar(this.resultado()?.pagina??0);this.api.historial(s.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:e=>{if(this.detalle()?.id===s.id)this.eventos.set(e);},error:e=>this.errorDetalle.set(apiError(e))});},error:e=>this.errorDetalle.set(apiError(e))});}
 @HostListener('document:keydown.escape') cerrar(){if(!this.guardando()){if(this.operacion())this.operacion.set(null);else{this.detalle.set(null);this.accion='';}}}
 puedeEditar(s:SolicitudVenta){return this.esMia(s)&&this.auth.can('VENTA_SOLICITAR')&&s.estado==='PENDIENTE';}
 puedeAnular(s:SolicitudVenta){return this.esMia(s)&&this.auth.can('VENTA_SOLICITAR')&&['PENDIENTE','EN_ATENCION'].includes(s.estado);}
 iniciarOperacion(s:SolicitudVenta,modo:'EDITAR'|'ANULAR'){
  if(this.guardando() || (modo==='EDITAR'?!this.puedeEditar(s):!this.puedeAnular(s)))return;
  this.modoOperacion=modo;this.operacion.set(s);this.edicionArmado=s.requiereArmado;this.edicionObservacion=s.observacion||'';this.edicionMotivo='';this.errorOperacion.set('');
 }
 cerrarOperacion(){if(!this.guardando())this.operacion.set(null);}
 guardarOperacion(){const s=this.operacion();if(!s||this.guardando())return;
  if(!this.edicionMotivo.trim()){this.errorOperacion.set('Escribe el motivo para conservar el historial.');return;}
  this.guardando.set(true);this.errorOperacion.set('');
  const peticion=this.modoOperacion==='EDITAR'?this.api.editar(s.id,{requiereArmado:this.edicionArmado,observacion:this.edicionObservacion.trim(),motivo:this.edicionMotivo.trim(),actualizadaEn:s.actualizadaEn}):this.api.cambiar(s.id,'cancelacion',{motivo:this.edicionMotivo.trim()});
  peticion.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.guardando.set(false);this.operacion.set(null);if(this.detalle()?.id===v.id)this.abrir(v);this.aviso.set(this.modoOperacion==='EDITAR'?'Solicitud corregida. Se conservó el historial.':v.estado==='CANCELACION_SOLICITADA'?'Se envió el pedido de anulación a Facturación.':'Solicitud anulada. Se conservó el historial.');this.cargar(this.resultado()?.pagina??0);},error:e=>{this.guardando.set(false);this.errorOperacion.set(apiError(e));}});
 }
 prepararAccion(a:string){this.accion=a;this.motivo='';this.errorDetalle.set('');}
 accionesFacturacion(s:SolicitudVenta):string[]{if(!this.auth.can('VENTA_ATENDER'))return [];
  if(s.estado==='CANCELACION_SOLICITADA')return ['ACEPTAR_CANCELACION','CONTINUAR'];
  return ['PENDIENTE','EN_ATENCION'].includes(s.estado)?['RECHAZAR']:[];}
 puedeVerificarMoto(s:SolicitudVenta){return ['PENDIENTE','EN_ATENCION'].includes(s.estado);}
 puedeRegistrarVenta(s:SolicitudVenta){return this.auth.can('VENTA_ATENDER')&&this.auth.can('VENTAS_REGISTRAR')&&s.estado==='EN_ATENCION';}
 esMia(s:SolicitudVenta){return s.solicitante===this.auth.access()?.nombreUsuario;}
 activa(s:SolicitudVenta){return ['PENDIENTE','EN_ATENCION','CANCELACION_SOLICITADA'].includes(s.estado);}
 async copiar(s:SolicitudVenta){try{await navigator.clipboard.writeText(datosMoto(s.moto));this.aviso.set('Datos copiados.');}catch{this.errorDetalle.set('No se pudo copiar. Selecciona los datos del detalle.');}}
 confirmar(){const s=this.detalle();if(!s||this.guardando())return;
 if(!this.acciones[this.accion])return;
 if(!this.motivo.trim()){this.errorDetalle.set('Escribe un motivo antes de confirmar.');return;}
 const ruta=this.accion==='CANCELAR'?'cancelacion':'atencion';
 const datos=this.accion==='CANCELAR'?{motivo:this.motivo.trim()}:{accion:this.accion,motivo:this.motivo.trim()};
 this.guardando.set(true);this.api.cambiar(s.id,ruta,datos).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.guardando.set(false);this.abrir(v);this.aviso.set('Cambio guardado. Se conservó el historial.');this.cargar(this.resultado()?.pagina??0);},error:e=>{this.guardando.set(false);this.errorDetalle.set(apiError(e));}});}
}

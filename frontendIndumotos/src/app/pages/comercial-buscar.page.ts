import { FocusDialogDirective } from '../core/focus-dialog.directive';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { apiError } from '../core/api-error';
import { ComercialService, MotoComercial, OpcionComercial, PaginaComercial, datosMoto, nombreEstado } from '../core/comercial.service';
@Component({selector:'app-comercial-buscar',imports:[FormsModule,RouterLink,DatePipe,FocusDialogDirective],templateUrl:'./comercial-buscar.page.html',styleUrl:'./comercial.page.css'})
export class ComercialBuscarPage {
 readonly api=inject(ComercialService);readonly auth=inject(AuthService);private readonly destroy=inject(DestroyRef);
 readonly opciones=signal<OpcionComercial[]>([]);readonly resultado=signal<PaginaComercial<MotoComercial>|null>(null);
 readonly seleccion=signal<MotoComercial|null>(null);readonly solicitando=signal(false);readonly busy=signal(false);readonly enviando=signal(false);
 readonly error=signal('');readonly errorDetalle=signal('');readonly aviso=signal('');readonly actualizado=signal<Date|null>(null);
 readonly nombre=nombreEstado;readonly texto=datosMoto;
 private version=0;
 filtros={marca:'',modelo:'',color:'',chasis:''};requiereArmado=false;observacion='';
 constructor(){this.api.opciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.opciones.set(v),error:e=>this.error.set(apiError(e))});}
 marcas(){return [...new Set(this.opciones().map(o=>o.marca))];}
 modelos(){return [...new Set(this.opciones().filter(o=>!this.filtros.marca || o.marca===this.filtros.marca).map(o=>o.modelo))];}
 colores(){return [...new Set(this.opciones().filter(o=>(!this.filtros.marca||o.marca===this.filtros.marca)&&(!this.filtros.modelo||o.modelo===this.filtros.modelo)).map(o=>o.color))];}
 cambio(){this.version++;this.resultado.set(null);this.error.set('');this.aviso.set('');}
 buscar(pagina=0){if(this.busy())return;this.error.set('');if(!Object.values(this.filtros).some(v=>v.trim())){this.error.set('Selecciona marca, modelo o color, o escribe el chasis.');return;}
 if(this.filtros.chasis.trim() && this.filtros.chasis.trim().length<4){this.error.set('Escribe el chasis completo o sus últimos cuatro caracteres.');return;}
 this.busy.set(true);const version=++this.version;const filtros=Object.fromEntries(Object.entries(this.filtros).map(([k,v])=>[k,v.trim()])) as typeof this.filtros;
 this.api.buscar(filtros,pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{if(version!==this.version){this.busy.set(false);return;}this.resultado.set(v);this.actualizado.set(new Date());this.busy.set(false);},error:e=>{this.resultado.set(null);this.error.set(apiError(e));this.busy.set(false);}});}
 limpiar(){this.filtros={marca:'',modelo:'',color:'',chasis:''};this.cambio();}
 abrir(m:MotoComercial,solicitar=false){this.seleccion.set(m);this.solicitando.set(solicitar);this.errorDetalle.set('');this.requiereArmado=false;this.observacion='';}
 @HostListener('document:keydown.escape') cerrar(){if(!this.enviando())this.seleccion.set(null);}
 async copiar(m:MotoComercial){try{await navigator.clipboard.writeText(datosMoto(m));this.aviso.set('Datos de la motocicleta copiados.');}catch{this.errorDetalle.set('No se pudo copiar. Puedes seleccionar los datos del detalle.');}}
 enviar(){const m=this.seleccion();if(!m||!m.puedeSolicitar||m.solicitudPropiaActiva||this.enviando())return;this.enviando.set(true);this.errorDetalle.set('');
 this.api.crear(m.id,this.requiereArmado,this.observacion.trim()).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:s=>{this.enviando.set(false);this.seleccion.set(null);this.aviso.set(`Solicitud #${s.id} enviada. Puedes seguirla en Mis solicitudes.`);this.buscar(this.resultado()?.pagina??0);},error:e=>{this.enviando.set(false);this.errorDetalle.set(apiError(e));this.buscar(this.resultado()?.pagina??0);}});}
}

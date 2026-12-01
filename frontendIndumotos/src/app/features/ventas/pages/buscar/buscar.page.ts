import { Subscription } from 'rxjs';
import { EdicionEnsamblajeStore } from '../../data/edicion-ensamblaje.store';
import { FotoMotoComponent } from '../../components/foto-moto/foto-moto.component';
import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';
import { FocusDialogDirective } from '../../../../shared/directives/focus-dialog.directive';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../../../core/auth/auth.service';
import { apiError } from '../../../../core/http/api-error';
import { ComercialService, MotoComercial, OpcionComercial, PaginaComercial, datosMoto, nombreEstado } from '../../data/comercial.api';
@Component({selector:'app-comercial-buscar',imports:[FotoMotoComponent,OpcionBuscableComponent,FormsModule,RouterLink,DatePipe,FocusDialogDirective],templateUrl:'./buscar.page.html',styleUrls:['../../comercial.page.css','./buscar.page.css']})
export class BuscarMotosPage {
 readonly pedidoSeleccion=signal<number|null>(null);private readonly borrador=inject(EdicionEnsamblajeStore);private readonly router=inject(Router);
 readonly api=inject(ComercialService);readonly auth=inject(AuthService);private readonly destroy=inject(DestroyRef);
 readonly opciones=signal<OpcionComercial[]>([]);readonly resultado=signal<PaginaComercial<MotoComercial>|null>(null);
 readonly seleccion=signal<MotoComercial|null>(null);readonly solicitando=signal(false);readonly busy=signal(false);readonly enviando=signal(false);
 readonly orientacion=signal('');readonly error=signal('');readonly errorDetalle=signal('');readonly aviso=signal('');readonly actualizado=signal<Date|null>(null);
 readonly nombre=nombreEstado;readonly texto=datosMoto;
 private consulta?:Subscription;private version=0;private readonly route=inject(ActivatedRoute);solicitudOrigen:number|null=null;
 readonly filtrosAbiertos=signal(false);readonly ubicaciones=signal<{id:number;nombre:string}[]>([]);
 filtros: {marca:string;modelo:string;color:string;chasis:string;ubicacionId?:string}={marca:'',modelo:'',color:'',chasis:'',ubicacionId:''};requiereArmado=false;observacion='';
 constructor(){this.api.ubicaciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.ubicaciones.set(v),error:e=>this.error.set(apiError(e))});this.api.opciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.opciones.set(v),error:e=>this.error.set(apiError(e))});
 this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{const pedido=Number(q.get('seleccionarPedido'));this.pedidoSeleccion.set(pedido>0&&this.borrador.leer(pedido)?pedido:null);if(pedido>0&&!this.pedidoSeleccion())this.error.set('Abre Editar desde el pedido para cambiar su moto.');if(!q.get('chasis')){this.buscar();return;}this.filtros={marca:q.get('marca')||'',modelo:q.get('modelo')||'',color:q.get('color')||'',chasis:q.get('chasis')||'',ubicacionId:''};const id=Number(q.get('solicitud'));this.solicitudOrigen=Number.isSafeInteger(id)&&id>0?id:null;this.buscar();});}

 estadoVisible(m:MotoComercial){
  if(m.disponibilidad!=='DISPONIBLE')return nombreEstado(m.disponibilidad);
  return ({EN_CAJA:'En almacén',EN_ESPERA:'En espera',EN_ENSAMBLAJE:'Armando'} as Record<string,string>)[m.preparacion]||'Disponible';
 }
 condicion(m:MotoComercial){return ({EN_CAJA:'En caja',ARMADA:'Armada',EN_ESPERA:'En espera',EN_ENSAMBLAJE:'Armando',SIN_CONFIRMAR:'Por confirmar'} as Record<string,string>)[m.preparacion]||'Por confirmar';}
 resumenEstado(m:MotoComercial){
  if(m.disponibilidad==='VENDIDA')return 'Tiene una venta confirmada. Consulta su ubicación y avance de ensamblaje.';
  if(m.disponibilidad!=='DISPONIBLE')return 'Esta unidad no está disponible para una nueva venta.';
  return ({EN_CAJA:'En caja y disponible para venta. Necesita ensamblaje antes de entregarla armada.',ARMADA:'Armada y disponible para venta.',EN_ESPERA:'El pedido de ensamblaje está en espera.',EN_ENSAMBLAJE:'Se está realizando el ensamblaje de esta moto.'} as Record<string,string>)[m.preparacion]||'Disponible para venta. Falta confirmar si está en caja o armada.';
 }
 muestraBloqueo(m:MotoComercial){return !['DISPONIBLE','VENDIDA'].includes(m.disponibilidad)&&!!m.motivo&&m.motivo!=='Sin bloqueo registrado';}

 inventarioCompleto(){return !Object.values(this.filtros).some(v=>v.trim());}
 cambiarMarca(valor:string){if(valor===this.filtros.marca)return;this.filtros.marca=valor;this.filtros.modelo='';this.filtros.color='';this.filtrarAutomaticamente();}
 cambiarModelo(valor:string){if(valor===this.filtros.modelo)return;this.filtros.modelo=valor;this.filtros.color='';this.filtrarAutomaticamente();}
 cambiarColor(valor:string){if(valor===this.filtros.color)return;this.filtros.color=valor;this.filtrarAutomaticamente();}
 cambiarUbicacion(valor:string){if(valor===this.filtros.ubicacionId)return;this.filtros.ubicacionId=valor;this.filtrarAutomaticamente();}
 private filtrarAutomaticamente(){this.cambio();if(!this.filtros.chasis.trim()||this.filtros.chasis.trim().length>=4)this.buscar();}
 marcas(){return [...new Set(this.opciones().map(o=>o.marca))];}
 modelos(){return [...new Set(this.opciones().filter(o=>!this.filtros.marca || o.marca===this.filtros.marca).map(o=>o.modelo))];}
 colores(){return [...new Set(this.opciones().filter(o=>(!this.filtros.marca||o.marca===this.filtros.marca)&&(!this.filtros.modelo||o.modelo===this.filtros.modelo)).map(o=>o.color))];}
 cambio(){this.consulta?.unsubscribe();this.busy.set(false);this.version++;this.resultado.set(null);this.error.set('');this.orientacion.set('');this.aviso.set('');}
 buscar(pagina=0){if(this.busy())return;this.error.set('');this.orientacion.set('');
 if(this.filtros.chasis.trim() && this.filtros.chasis.trim().length<4){this.error.set('Escribe el chasis completo o sus últimos cuatro caracteres.');return;}
 this.busy.set(true);const version=++this.version;const filtros=Object.fromEntries(Object.entries(this.filtros).map(([k,v])=>[k,v.trim()])) as typeof this.filtros;
 this.consulta=this.api.buscar(filtros,pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{if(version!==this.version){this.busy.set(false);return;}this.resultado.set(v);this.actualizado.set(new Date());this.busy.set(false);},error:e=>{this.resultado.set(null);
 const mensaje=apiError(e);
 if(e.status===400&&!Object.values(filtros).some(v=>v.trim())&&mensaje==='Selecciona un filtro o escribe el chasis para buscar.'){
  this.orientacion.set('Puedes buscar por chasis o utilizar los filtros para encontrar una moto.');
 }else this.error.set(mensaje);
 this.busy.set(false);}});}
 totalPaginas(){return Math.max(1,Math.ceil((this.resultado()?.totalElementos??0)/10));}
 paginasVisibles(){const actual=this.resultado()?.pagina??0;const total=this.totalPaginas();const inicio=Math.max(0,Math.min(actual-2,total-5));return Array.from({length:Math.min(5,total)},(_,i)=>inicio+i);}
 irPagina(pagina:number){if(this.busy()||!Number.isInteger(pagina)||pagina<0||pagina>=this.totalPaginas()||pagina===this.resultado()?.pagina)return;this.buscar(pagina);}
 limpiar(){this.filtros={marca:'',modelo:'',color:'',chasis:'',ubicacionId:''};this.cambio();this.buscar();}
 abrir(m:MotoComercial,solicitar=false){this.seleccion.set(m);this.solicitando.set(solicitar);this.errorDetalle.set('');this.requiereArmado=false;this.observacion='';}
 @HostListener('document:keydown.escape') cerrar(){if(!this.enviando())this.seleccion.set(null);}
 async copiarValor(valor:string,campo:string){try{await navigator.clipboard.writeText(valor);this.aviso.set(campo+' copiado.');setTimeout(()=>this.aviso.set(''),4500);}catch{this.errorDetalle.set('No se pudo copiar. Puedes seleccionar el valor.');}}
 datos(m:MotoComercial){return [{campo:'Marca',valor:m.marca},{campo:'Modelo',valor:m.modelo},{campo:'Color',valor:m.color},{campo:'Chasis completo',valor:m.chasis},{campo:'Número de motor',valor:m.numeroMotor},{campo:'DUA',valor:m.dua},{campo:'Ítem',valor:m.itemDua}];}
 motivoEnsamblaje(m:MotoComercial){if(m.armadoPendiente)return 'Esta moto ya tiene un pedido de armado activo.';if(!['DISPONIBLE','VENDIDA'].includes(m.disponibilidad))return 'No se puede iniciar: '+nombreEstado(m.disponibilidad).toLowerCase()+'.';return ({ARMADA:'Esta moto ya está armada.',EN_ESPERA:'Esta moto ya está esperando preparación.',EN_ENSAMBLAJE:'Esta moto ya se encuentra en ensamblaje.',SIN_CONFIRMAR:'Primero confirma si la moto está en caja o armada.'} as Record<string,string>)[m.preparacion]||'';}

 motivoSeleccion(m:MotoComercial){const id=this.pedidoSeleccion();const d=id?this.borrador.leer(id):null;if(d&&m.id===(d.moto?.id??d.pedido.motocicletaId))return 'Esta unidad ya está seleccionada.';if(d&&m.id===d.pedido.motocicletaId)return '';return this.motivoEnsamblaje(m);}
 elegirParaPedido(m:MotoComercial){const id=this.pedidoSeleccion();if(!id||this.motivoSeleccion(m)||this.enviando())return;
  if(!this.borrador.elegir(id,m)){this.error.set('La edición venció. Abre nuevamente el pedido.');return;}
  void this.router.navigate(['/app/ventas/ensamblaje'],{queryParams:{editarPedido:id}});
 }
 volverEdicion(){const id=this.pedidoSeleccion();if(id)void this.router.navigate(['/app/ventas/ensamblaje'],{queryParams:{editarPedido:id}});}
 enviar(){const m=this.seleccion();if(!m||!m.puedeSolicitar||m.solicitudPropiaActiva||this.enviando())return;this.enviando.set(true);this.errorDetalle.set('');
 this.api.crear(m.id,this.requiereArmado,this.observacion.trim()).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:s=>{this.enviando.set(false);this.seleccion.set(null);this.aviso.set(`Solicitud #${s.id} enviada. Puedes seguirla en Mis solicitudes.`);this.buscar(this.resultado()?.pagina??0);},error:e=>{this.enviando.set(false);this.errorDetalle.set(apiError(e));this.buscar(this.resultado()?.pagina??0);}});}
}

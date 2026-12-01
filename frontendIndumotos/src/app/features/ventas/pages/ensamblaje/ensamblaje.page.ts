import { LucideBike, LucideEye, LucidePencil, LucideX, LucideSearch, LucideRefreshCw, LucideCheck, LucideInfo } from '@lucide/angular';
import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EdicionEnsamblajeStore } from '../../data/edicion-ensamblaje.store';
import { FotoMotoComponent } from '../../components/foto-moto/foto-moto.component';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { FocusDialogDirective } from '../../../../shared/directives/focus-dialog.directive';
import { AuthService } from '../../../../core/auth/auth.service';
import { ComercialService, MotoComercial, OpcionComercial } from '../../data/comercial.api';
import { apiError } from '../../../../core/http/api-error';
import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';
import { EnsamblajeApi } from '../../data/ensamblaje.api';
import { EventoArmado, Pedido } from '../../models/ensamblaje.model';
@Component({selector:'app-ensamblaje',imports:[FotoMotoComponent,LucideBike,LucideEye,LucidePencil,LucideX,LucideSearch,LucideRefreshCw,LucideCheck,LucideInfo,FormsModule,DatePipe,OpcionBuscableComponent,FocusDialogDirective],templateUrl:'./ensamblaje.page.html',styleUrls:['../../comercial.page.css','./ensamblaje.page.css']})
export class EnsamblajePage {
 readonly auth=inject(AuthService);private readonly borrador=inject(EdicionEnsamblajeStore);private readonly router=inject(Router);private ensamblaje=inject(EnsamblajeApi);private api=inject(ComercialService);private route=inject(ActivatedRoute);private destroy=inject(DestroyRef);
 readonly pedidos=signal<Pedido[]>([]);readonly opciones=signal<OpcionComercial[]>([]);readonly motos=signal<MotoComercial[]>([]);readonly seleccion=signal<MotoComercial|null>(null);readonly mecanicos=signal<string[]>([]);
 readonly error=signal('');readonly aviso=signal('');readonly busy=signal(false);readonly buscando=signal(false);readonly cargandoLista=signal(false);readonly detalle=signal<Pedido|null>(null);readonly confirmando=signal<Pedido|null>(null);readonly historia=signal<EventoArmado[]>([]);readonly errorCambio=signal('');readonly cargandoDetalle=signal(false);
 readonly motoEdicion=signal<MotoComercial|null>(null);readonly cargandoMotoEdicion=signal(false);
 readonly gestion=signal<{pedido:Pedido;accion:'editar'|'anular'}|null>(null);readonly errorGestion=signal('');mecanicoEdicion='';observacionEdicion='';motivoGestion='';
 estadosElegidos:Record<number,string>={};motivoCambio='';confirmarTerminada=false;private listaInicial=false;
 filtros={marca:'',modelo:'',color:'',chasis:''};mecanico='';observacion='';reposicionId:number|null=null;filtroLista='';filtroEstado='';
 readonly fecha=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',dateStyle:'long'}).format(new Date());
 coordina(){return this.auth.can('VENTA_ATENDER');}
 almacen(){return this.auth.can('PREPARACION_ACTUALIZAR');}
 constructor(){this.actualizar();interval(10000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(!this.busy()&&!document.hidden)this.actualizar();});if(this.coordina()){
 this.ensamblaje.mecanicos().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.mecanicos.set(v),error:e=>this.error.set(apiError(e))});
 this.api.opciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.opciones.set(v),error:e=>this.error.set(apiError(e))});
 this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{const editar=Number(q.get('editarPedido'));if(editar>0){this.restaurarEdicion(editar);return;}const rep=Number(q.get('reposicion'));this.reposicionId=rep>0?rep:null;const id=Number(q.get('moto'));if(id>0)this.api.moto(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>this.elegir(m),error:e=>this.error.set(apiError(e))});else if(q.get('marca')){this.filtros={marca:q.get('marca')||'',modelo:q.get('modelo')||'',color:q.get('color')||'',chasis:''};this.buscar();}});
 }}
 marcas(){return [...new Set(this.opciones().map(o=>o.marca))];}
 modelos(){return [...new Set(this.opciones().filter(o=>!this.filtros.marca||o.marca===this.filtros.marca).map(o=>o.modelo))];}
 colores(){return [...new Set(this.opciones().filter(o=>(!this.filtros.marca||o.marca===this.filtros.marca)&&(!this.filtros.modelo||o.modelo===this.filtros.modelo)).map(o=>o.color))];}
 cambiar(){this.seleccion.set(null);this.motos.set([]);}
 buscar(){if(this.buscando())return;this.error.set('');if(!Object.values(this.filtros).some(x=>x.trim())){this.error.set('Escribe el chasis o elige una marca, modelo o color.');return;}this.buscando.set(true);this.seleccion.set(null);this.api.buscar(this.filtros,0).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.motos.set(r.items);this.buscando.set(false);if(r.items.length===1)this.elegir(r.items[0]);},error:e=>{this.buscando.set(false);this.error.set(apiError(e));}});}
 elegir(m:MotoComercial){this.seleccion.set(m);this.filtros={marca:m.marca,modelo:m.modelo,color:m.color,chasis:m.chasis};}
 motivo(m:MotoComercial){if(m.armadoPendiente)return 'Esta moto ya tiene un pedido activo.';if(m.preparacion!=='EN_CAJA')return m.preparacion==='ARMADA'?'Esta moto ya está armada.':'Solo se puede iniciar cuando la preparación está confirmada En caja.';if(!['DISPONIBLE','VENDIDA'].includes(m.disponibilidad))return 'Revisa su disponibilidad, tránsito o bloqueos.';return '';}
 enviar(){const m=this.seleccion();if(!m||this.busy()||this.motivo(m))return;this.error.set('');this.aviso.set('');if(!this.mecanicos().includes(this.mecanico)){this.error.set('Selecciona un mecánico.');return;}this.busy.set(true);this.ensamblaje.crear({motocicletaId:m.id,mecanico:this.mecanico,observacion:this.observacion,reposicionId:this.reposicionId}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:p=>{this.busy.set(false);this.seleccion.set({...m,armadoPendiente:true});this.aviso.set(`Pedido #${p.id} enviado a Almacén. Mecánico: ${p.mecanico}.`);this.actualizar();},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 actualizar(){if(this.cargandoLista())return;this.cargandoLista.set(true);this.ensamblaje.listar().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{
 if(this.listaInicial&&this.coordina()){const anteriores=new Map(this.pedidos().map(p=>[p.id,p.estado]));const terminados=v.filter(p=>p.estado==='TERMINADO'&&anteriores.has(p.id)&&anteriores.get(p.id)!=='TERMINADO');if(terminados.length)this.aviso.set(terminados.map(p=>`${p.mecanico} confirmó armada la moto ${p.chasis}. Lista para coordinar su revisión y traslado.`).join(' '));}
 this.listaInicial=true;this.pedidos.set(v);for(const p of v)if(!this.estadosElegidos[p.id])this.estadosElegidos[p.id]=p.estado==='EN_ESPERA'?'PENDIENTE':p.estado;this.cargandoLista.set(false);},error:e=>{this.cargandoLista.set(false);this.error.set(apiError(e));}});}
 visibles(){const q=this.filtroLista.toLocaleLowerCase();return this.pedidos().filter(p=>[p.chasis,p.marca,p.modelo,p.color,p.mecanico,this.nombre(p.estado)].join(' ').toLocaleLowerCase().includes(q)&&(!this.filtroEstado||(p.estado==='EN_ESPERA'?'PENDIENTE':p.estado)===this.filtroEstado));}
 etapa(p:Pedido){return p.estado==='TERMINADO'?2:p.estado==='EN_PROCESO'?1:0;}
 inicialesMecanico(nombre:string){return nombre.trim().split(/\s+/).map(v=>v[0]).join('').slice(0,2).toUpperCase();}
 abrir(p:Pedido){this.detalle.set(p);this.historia.set([]);this.error.set('');this.cargandoDetalle.set(true);this.ensamblaje.ver(p.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.cargandoDetalle.set(false);this.detalle.set(v);this.pedidos.update(lista=>lista.map(x=>x.id===v.id?v:x));},error:e=>{this.cargandoDetalle.set(false);this.error.set(apiError(e));}});this.ensamblaje.historial(p.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:h=>this.historia.set(h),error:e=>this.error.set(apiError(e))});}
 cerrarDetalle(){if(!this.cargandoDetalle())this.detalle.set(null);}
 elegirEstado(p:Pedido){if(this.busy())return;const siguiente=this.estadosElegidos[p.id];if(!siguiente||siguiente===p.estado)return;this.confirmando.set(p);this.motivoCambio='';this.confirmarTerminada=false;this.errorCambio.set('');}
 requiereMotivo(){const p=this.confirmando();return !!p&&(p.estado==='TERMINADO'||this.estadosElegidos[p.id]==='PENDIENTE');}
 cerrarConfirmacion(){if(!this.busy())this.confirmando.set(null);}
 guardarEstado(){const p=this.confirmando();if(!p||this.busy())return;const estado=this.estadosElegidos[p.id];this.errorCambio.set('');if(this.requiereMotivo()&&!this.motivoCambio.trim()){this.errorCambio.set('Escribe el motivo para dejarla en espera o corregir el estado.');return;}if(estado==='TERMINADO'&&!this.confirmarTerminada){this.errorCambio.set('Marca la confirmación solo si esta moto está completamente armada.');return;}
 this.busy.set(true);this.ensamblaje.avanzar(p.id,{estado,estadoEsperado:p.estado,actualizadoEn:p.actualizadoEn,confirmarTerminada:this.confirmarTerminada,motivo:this.motivoCambio.trim()}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.busy.set(false);this.confirmando.set(null);this.aviso.set(`Pedido #${p.id}: ${this.nombre(estado)} guardado. Cristian verá este avance.`);this.actualizar();},error:e=>{this.busy.set(false);this.errorCambio.set(apiError(e));this.actualizar();}});}
 motivoGestionBloqueada(p:Pedido){return ['PENDIENTE','EN_ESPERA'].includes(p.estado)?'':p.estado==='CANCELADO'?'Este pedido ya fue anulado.':p.estado==='TERMINADO'?'La moto ya está armada.':'El mecánico ya está armando esta moto. Coordina cualquier cambio con él.';}
 abrirGestion(p:Pedido,accion:'editar'|'anular'){
  if(this.busy()||!this.coordina()||this.motivoGestionBloqueada(p))return;
  this.borrador.limpiar();this.cargandoMotoEdicion.set(false);this.motoEdicion.set(null);this.gestion.set({pedido:p,accion});this.mecanicoEdicion=p.mecanico;this.observacionEdicion=p.observacion;this.motivoGestion='';this.errorGestion.set('');
 }
 cerrarGestion(){if(!this.busy()){this.gestion.set(null);this.cargandoMotoEdicion.set(false);this.motoEdicion.set(null);this.borrador.limpiar();void this.router.navigate([],{relativeTo:this.route,queryParams:{editarPedido:null},queryParamsHandling:'merge',replaceUrl:true});}}
 cambiarMotoPedido(){
  const g=this.gestion();if(!g||g.accion!=='editar'||this.busy())return;
  this.borrador.guardar({pedido:g.pedido,mecanico:this.mecanicoEdicion,observacion:this.observacionEdicion,motivo:this.motivoGestion,moto:this.motoEdicion()});
  void this.router.navigate(['/app/ventas/buscar'],{queryParams:{seleccionarPedido:g.pedido.id}});
 }
 private restaurarEdicion(id:number){
  const d=this.borrador.leer(id);if(!d){this.error.set('La edición ya no está disponible. Abre de nuevo el pedido para editarlo.');return;}
  this.gestion.set({pedido:d.pedido,accion:'editar'});this.mecanicoEdicion=d.mecanico;this.observacionEdicion=d.observacion;this.motivoGestion=d.motivo;this.motoEdicion.set(d.moto);this.errorGestion.set('');
  if(d.moto){this.cargandoMotoEdicion.set(true);const unidad=d.moto.id;this.api.moto(unidad).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>{this.cargandoMotoEdicion.set(false);this.motoEdicion.set(m);},error:e=>{this.errorGestion.set(apiError(e));/* Mantener bloqueo para no guardar otra unidad por error. */}});}
 }
 unidadEdicion(){const g=this.gestion();return !g?null:this.motoEdicion()??{id:g.pedido.motocicletaId,marca:g.pedido.marca,modelo:g.pedido.modelo,color:g.pedido.color,chasis:g.pedido.chasis};}
 cambioReal(){const g=this.gestion();return !!g&&(g.accion==='anular'||this.mecanicoEdicion!==g.pedido.mecanico||this.observacionEdicion.trim()!==g.pedido.observacion||(this.motoEdicion()?.id??g.pedido.motocicletaId)!==g.pedido.motocicletaId);}
 motivoNuevaMoto(){const g=this.gestion(),m=this.motoEdicion();return g&&m&&m.id!==g.pedido.motocicletaId?this.motivo(m):'';}

 guardarGestion(){
  const g=this.gestion();if(!g||this.busy()||this.cargandoMotoEdicion())return;this.errorGestion.set('');if(this.motivoNuevaMoto()){this.errorGestion.set(this.motivoNuevaMoto());return;}
  if(!this.motivoGestion.trim()){this.errorGestion.set('Escribe el motivo del cambio.');return;}
  if(g.accion==='editar'&&!this.mecanicos().includes(this.mecanicoEdicion)){this.errorGestion.set('Selecciona un mecánico.');return;}
  const cambio={motivo:this.motivoGestion.trim(),estadoEsperado:g.pedido.estado,actualizadoEn:g.pedido.actualizadoEn};
  this.busy.set(true);
  const envio=g.accion==='editar'?this.ensamblaje.editar(g.pedido.id,{...cambio,motocicletaId:this.motoEdicion()?.id??g.pedido.motocicletaId,mecanico:this.mecanicoEdicion,observacion:this.observacionEdicion.trim()}):this.ensamblaje.anular(g.pedido.id,cambio);
  envio.pipe(takeUntilDestroyed(this.destroy)).subscribe({next:p=>{
    this.busy.set(false);this.gestion.set(null);this.borrador.limpiar();this.motoEdicion.set(null);void this.router.navigate([],{relativeTo:this.route,queryParams:{editarPedido:null},queryParamsHandling:'merge',replaceUrl:true});this.pedidos.update(v=>v.map(x=>x.id===p.id?p:x));
    this.aviso.set(`Pedido #${p.id} ${g.accion==='editar'?'actualizado':'anulado'}. El historial se conserva.`);
    if((g.accion==='anular'||g.pedido.motocicletaId!==p.motocicletaId)&&this.seleccion()?.id===g.pedido.motocicletaId)this.seleccion.update(m=>m?{...m,armadoPendiente:false,preparacion:'EN_CAJA'}:null);
    if(this.detalle()?.id===p.id)this.detalle.set(p);this.actualizar();
  },error:e=>{this.busy.set(false);this.errorGestion.set(apiError(e));this.actualizar();}});
 }
 nombre(estado:string){return ({PENDIENTE:'En espera',EN_PROCESO:'Armando',TERMINADO:'Armada',CANCELADO:'Anulado',EDITADO:'Pedido editado',MOTO_CAMBIADA:'Motocicleta corregida',EN_ESPERA:'En espera'} as Record<string,string>)[estado]||estado;}
}

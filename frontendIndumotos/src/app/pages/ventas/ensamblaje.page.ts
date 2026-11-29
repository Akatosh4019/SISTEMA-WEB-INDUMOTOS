import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { FocusDialogDirective } from '../../core/focus-dialog.directive';
import { AuthService } from '../../core/auth.service';
import { MotoVenta, OpcionVenta, VentasApi, nombrePreparacion } from '../../core/ventas';
import { apiError } from '../../core/api-error';
import { OpcionBuscableComponent } from '../../shared/opcion-buscable.component';
interface Pedido {id:number;motocicletaId:number;marca:string;modelo:string;color:string;chasis:string;mecanico:string;estado:string;observacion:string;solicitante:string;fecha:string;reposicionId:number|null;actualizadoEn:string;vistoPor:string|null;vistoEn:string|null}
@Component({selector:'app-ensamblaje',imports:[FormsModule,DatePipe,OpcionBuscableComponent,FocusDialogDirective],templateUrl:'./ensamblaje.page.html',styleUrls:['./coordinacion.css','./ensamblaje.page.css']})
export class EnsamblajePage {
 readonly auth=inject(AuthService);private http=inject(HttpClient);private api=inject(VentasApi);private route=inject(ActivatedRoute);private destroy=inject(DestroyRef);
 readonly pedidos=signal<Pedido[]>([]);readonly opciones=signal<OpcionVenta[]>([]);readonly motos=signal<MotoVenta[]>([]);readonly seleccion=signal<MotoVenta|null>(null);readonly mecanicos=signal<string[]>([]);
 readonly error=signal('');readonly aviso=signal('');readonly busy=signal(false);readonly buscando=signal(false);readonly cargandoLista=signal(false);readonly detalle=signal<Pedido|null>(null);readonly confirmando=signal<Pedido|null>(null);readonly historia=signal<{estado:string;actor:string;motivo:string;fecha:string}[]>([]);readonly errorCambio=signal('');readonly cargandoDetalle=signal(false);
 estadosElegidos:Record<number,string>={};motivoCambio='';confirmarTerminada=false;private listaInicial=false;
 filtros={marca:'',modelo:'',color:'',chasis:''};mecanico='';observacion='';reposicionId:number|null=null;filtroLista='';
 readonly fecha=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',dateStyle:'long'}).format(new Date());
 coordina(){return ['ADMIN','FACTURACION'].includes(this.auth.access()?.rolCodigo||'');}
 almacen(){return ['ADMIN','ALMACEN','ENSAMBLAJE'].includes(this.auth.access()?.rolCodigo||'');}
 constructor(){this.actualizar();interval(10000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(!this.busy()&&!document.hidden)this.actualizar();});if(this.coordina()){
 this.http.get<string[]>('/api/v1/ensamblaje/mecanicos').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.mecanicos.set(v),error:e=>this.error.set(apiError(e))});
 this.api.opciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.opciones.set(v),error:e=>this.error.set(apiError(e))});
 this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{const rep=Number(q.get('reposicion'));this.reposicionId=rep>0?rep:null;const id=Number(q.get('moto'));if(id>0)this.api.moto(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>this.elegir(m),error:e=>this.error.set(apiError(e))});else if(q.get('marca')){this.filtros={marca:q.get('marca')||'',modelo:q.get('modelo')||'',color:q.get('color')||'',chasis:''};this.buscar();}});
 }}
 marcas(){return [...new Set(this.opciones().map(o=>o.marca))];}
 modelos(){return [...new Set(this.opciones().filter(o=>!this.filtros.marca||o.marca===this.filtros.marca).map(o=>o.modelo))];}
 colores(){return [...new Set(this.opciones().filter(o=>(!this.filtros.marca||o.marca===this.filtros.marca)&&(!this.filtros.modelo||o.modelo===this.filtros.modelo)).map(o=>o.color))];}
 cambiar(){this.seleccion.set(null);this.motos.set([]);}
 buscar(){if(this.buscando())return;this.error.set('');if(!Object.values(this.filtros).some(x=>x.trim())){this.error.set('Escribe el chasis o elige una marca, modelo o color.');return;}this.buscando.set(true);this.seleccion.set(null);this.api.buscar(this.filtros,0).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.motos.set(r.items);this.buscando.set(false);if(r.items.length===1)this.elegir(r.items[0]);},error:e=>{this.buscando.set(false);this.error.set(apiError(e));}});}
 elegir(m:MotoVenta){this.seleccion.set(m);this.filtros={...this.filtros,marca:m.marca,modelo:m.modelo,color:m.color};}
 motivo(m:MotoVenta){if(m.armadoPendiente)return 'Esta moto ya tiene un pedido activo.';if(m.preparacion!=='EN_CAJA')return m.preparacion==='ARMADA'?'Esta moto ya está armada.':'Solo se puede iniciar cuando la preparación está confirmada En caja.';if(!['DISPONIBLE','VENDIDA'].includes(m.disponibilidad))return 'Revisa su disponibilidad, tránsito o bloqueos.';return '';}
 enviar(){const m=this.seleccion();if(!m||this.busy()||this.motivo(m))return;this.error.set('');this.aviso.set('');if(!this.mecanicos().includes(this.mecanico)){this.error.set('Selecciona un mecánico.');return;}this.busy.set(true);this.http.post<Pedido>('/api/v1/ensamblaje',{motocicletaId:m.id,mecanico:this.mecanico,observacion:this.observacion,reposicionId:this.reposicionId}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:p=>{this.busy.set(false);this.seleccion.set({...m,armadoPendiente:true});this.aviso.set(`Pedido #${p.id} enviado a Almacén. Mecánico: ${p.mecanico}.`);this.actualizar();},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 actualizar(){if(this.cargandoLista())return;this.cargandoLista.set(true);this.http.get<Pedido[]>('/api/v1/ensamblaje').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{
 if(this.listaInicial&&this.coordina()){const anteriores=new Map(this.pedidos().map(p=>[p.id,p.estado]));const terminados=v.filter(p=>p.estado==='TERMINADO'&&anteriores.has(p.id)&&anteriores.get(p.id)!=='TERMINADO');if(terminados.length)this.aviso.set(terminados.map(p=>`${p.mecanico} confirmó armada la moto ${p.chasis}. Lista para coordinar su revisión y traslado.`).join(' '));}
 this.listaInicial=true;this.pedidos.set(v);for(const p of v)if(!this.estadosElegidos[p.id])this.estadosElegidos[p.id]=p.estado==='EN_ESPERA'?'PENDIENTE':p.estado;this.cargandoLista.set(false);},error:e=>{this.cargandoLista.set(false);this.error.set(apiError(e));}});}
 visibles(){const q=this.filtroLista.toLocaleLowerCase();return this.pedidos().filter(p=>[p.chasis,p.marca,p.modelo,p.color,p.mecanico,this.nombre(p.estado)].join(' ').toLocaleLowerCase().includes(q));}
 abrir(p:Pedido){this.detalle.set(p);this.historia.set([]);this.error.set('');this.cargandoDetalle.set(true);this.http.post<Pedido>(`/api/v1/ensamblaje/${p.id}/vista`,{}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>{this.cargandoDetalle.set(false);this.detalle.set(v);this.pedidos.update(lista=>lista.map(x=>x.id===v.id?v:x));},error:e=>{this.cargandoDetalle.set(false);this.error.set(apiError(e));}});this.http.get<{estado:string;actor:string;motivo:string;fecha:string}[]>(`/api/v1/ensamblaje/${p.id}/historial`).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:h=>this.historia.set(h),error:e=>this.error.set(apiError(e))});}
 cerrarDetalle(){if(!this.cargandoDetalle())this.detalle.set(null);}
 elegirEstado(p:Pedido){if(this.busy())return;const siguiente=this.estadosElegidos[p.id];if(!siguiente||siguiente===p.estado)return;this.confirmando.set(p);this.motivoCambio='';this.confirmarTerminada=false;this.errorCambio.set('');}
 requiereMotivo(){const p=this.confirmando();return !!p&&(p.estado==='TERMINADO'||this.estadosElegidos[p.id]==='PENDIENTE');}
 cerrarConfirmacion(){if(!this.busy())this.confirmando.set(null);}
 guardarEstado(){const p=this.confirmando();if(!p||this.busy())return;const estado=this.estadosElegidos[p.id];this.errorCambio.set('');if(this.requiereMotivo()&&!this.motivoCambio.trim()){this.errorCambio.set('Escribe el motivo para dejarla en espera o corregir el estado.');return;}if(estado==='TERMINADO'&&!this.confirmarTerminada){this.errorCambio.set('Marca la confirmación solo si esta moto está completamente armada.');return;}
 this.busy.set(true);this.http.post(`/api/v1/ensamblaje/${p.id}/avance`,{estado,estadoEsperado:p.estado,actualizadoEn:p.actualizadoEn,confirmarTerminada:this.confirmarTerminada,motivo:this.motivoCambio.trim()}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.busy.set(false);this.confirmando.set(null);this.aviso.set(`Pedido #${p.id}: ${this.nombre(estado)} guardado. Facturación verá este avance.`);this.actualizar();},error:e=>{this.busy.set(false);this.errorCambio.set(apiError(e));this.actualizar();}});}
 preparacion=nombrePreparacion;
 nombre(estado:string){return ({PENDIENTE:'En espera',EN_PROCESO:'Armando',TERMINADO:'Armada',CANCELADO:'Cancelado',EN_ESPERA:'En espera'} as Record<string,string>)[estado]||estado;}
}

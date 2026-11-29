import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../core/auth.service';
import { ComercialService, MotoComercial, OpcionComercial } from '../core/comercial.service';
import { apiError } from '../core/api-error';
import { OpcionBuscableComponent } from '../shared/opcion-buscable.component';
interface Pedido {id:number;motocicletaId:number;marca:string;modelo:string;color:string;chasis:string;mecanico:string;estado:string;observacion:string;solicitante:string;fecha:string;reposicionId:number|null}
@Component({selector:'app-ensamblaje',imports:[FormsModule,DatePipe,OpcionBuscableComponent],templateUrl:'./ensamblaje.page.html',styleUrls:['./comercial.page.css','./ensamblaje.page.css']})
export class EnsamblajePage {
 readonly auth=inject(AuthService);private http=inject(HttpClient);private api=inject(ComercialService);private route=inject(ActivatedRoute);private destroy=inject(DestroyRef);
 readonly pedidos=signal<Pedido[]>([]);readonly opciones=signal<OpcionComercial[]>([]);readonly motos=signal<MotoComercial[]>([]);readonly seleccion=signal<MotoComercial|null>(null);readonly mecanicos=signal<string[]>([]);
 readonly error=signal('');readonly aviso=signal('');readonly busy=signal(false);readonly buscando=signal(false);
 filtros={marca:'',modelo:'',color:'',chasis:''};mecanico='';observacion='';reposicionId:number|null=null;filtroLista='';
 readonly fecha=new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',dateStyle:'long'}).format(new Date());
 coordina(){return ['ADMIN','FACTURACION'].includes(this.auth.access()?.rolCodigo||'');}
 almacen(){return ['ADMIN','ALMACEN'].includes(this.auth.access()?.rolCodigo||'');}
 constructor(){this.actualizar();if(this.coordina()){
 this.http.get<string[]>('/api/v1/ensamblaje/mecanicos').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.mecanicos.set(v),error:e=>this.error.set(apiError(e))});
 this.api.opciones().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.opciones.set(v),error:e=>this.error.set(apiError(e))});
 this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{const rep=Number(q.get('reposicion'));this.reposicionId=rep>0?rep:null;const id=Number(q.get('moto'));if(id>0)this.api.moto(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>this.elegir(m),error:e=>this.error.set(apiError(e))});else if(q.get('marca')){this.filtros={marca:q.get('marca')||'',modelo:q.get('modelo')||'',color:q.get('color')||'',chasis:''};this.buscar();}});
 }}
 marcas(){return [...new Set(this.opciones().map(o=>o.marca))];}
 modelos(){return [...new Set(this.opciones().filter(o=>!this.filtros.marca||o.marca===this.filtros.marca).map(o=>o.modelo))];}
 colores(){return [...new Set(this.opciones().filter(o=>(!this.filtros.marca||o.marca===this.filtros.marca)&&(!this.filtros.modelo||o.modelo===this.filtros.modelo)).map(o=>o.color))];}
 cambiar(){this.seleccion.set(null);this.motos.set([]);}
 buscar(){if(this.buscando())return;this.error.set('');if(!Object.values(this.filtros).some(x=>x.trim())){this.error.set('Escribe el chasis o elige una marca, modelo o color.');return;}this.buscando.set(true);this.seleccion.set(null);this.api.buscar(this.filtros,0).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.motos.set(r.items);this.buscando.set(false);if(r.items.length===1)this.elegir(r.items[0]);},error:e=>{this.buscando.set(false);this.error.set(apiError(e));}});}
 elegir(m:MotoComercial){this.seleccion.set(m);this.filtros={marca:m.marca,modelo:m.modelo,color:m.color,chasis:m.chasis};}
 motivo(m:MotoComercial){if(m.armadoPendiente)return 'Esta moto ya tiene un pedido activo.';if(m.preparacion!=='EN_CAJA')return m.preparacion==='ARMADA'?'Esta moto ya está armada.':'Solo se puede iniciar cuando la preparación está confirmada En caja.';if(!['DISPONIBLE','VENDIDA'].includes(m.disponibilidad))return 'Revisa su disponibilidad, tránsito o bloqueos.';return '';}
 enviar(){const m=this.seleccion();if(!m||this.busy()||this.motivo(m))return;this.error.set('');this.aviso.set('');if(!this.mecanicos().includes(this.mecanico)){this.error.set('Selecciona un mecánico.');return;}this.busy.set(true);this.http.post<Pedido>('/api/v1/ensamblaje',{motocicletaId:m.id,mecanico:this.mecanico,observacion:this.observacion,reposicionId:this.reposicionId}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:p=>{this.busy.set(false);this.seleccion.set({...m,armadoPendiente:true});this.aviso.set(`Pedido #${p.id} enviado a Almacén. Mecánico: ${p.mecanico}.`);this.actualizar();},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 actualizar(){this.http.get<Pedido[]>('/api/v1/ensamblaje').pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.pedidos.set(v),error:e=>this.error.set(apiError(e))});}
 visibles(){const q=this.filtroLista.toLowerCase();return this.pedidos().filter(p=>[p.chasis,p.marca,p.modelo,p.mecanico,p.estado].join(' ').toLowerCase().includes(q));}
 avanzar(p:Pedido){if(this.busy())return;this.error.set('');this.busy.set(true);this.http.post(`/api/v1/ensamblaje/${p.id}/avance`,{estado:p.estado==='PENDIENTE'?'EN_PROCESO':'TERMINADO'}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:()=>{this.busy.set(false);this.aviso.set('Avance guardado. La preparación de la moto se actualizó.');this.actualizar();},error:e=>{this.busy.set(false);this.error.set(apiError(e));}});}
 nombre(estado:string){return ({PENDIENTE:'Pendiente en Almacén',EN_PROCESO:'En ensamblaje',TERMINADO:'Armada',CANCELADO:'Cancelado',EN_ESPERA:'En espera'} as Record<string,string>)[estado]||estado;}
}

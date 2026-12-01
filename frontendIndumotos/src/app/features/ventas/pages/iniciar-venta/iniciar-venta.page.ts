import { FocusDialogDirective } from '../../../../shared/directives/focus-dialog.directive';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ComercialService, MotoComercial, nombreEstado } from '../../data/comercial.api';
import { DatosVenta, PaginaVentas, RegistroVenta, RegistroVentasService } from '../../data/registro-ventas.api';
import { AuthService } from '../../../../core/auth/auth.service';
import { apiError } from '../../../../core/http/api-error';
import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';

@Component({selector:'app-iniciar-venta',imports:[FocusDialogDirective,FormsModule,RouterLink,DatePipe,DecimalPipe,OpcionBuscableComponent],
 templateUrl:'./iniciar-venta.page.html',styleUrls:['../../comercial.page.css','./iniciar-venta.page.css']})
export class IniciarVentaPage {
  readonly auth=inject(AuthService);private readonly api=inject(ComercialService);private readonly ventas=inject(RegistroVentasService);
  private readonly router=inject(Router);private readonly route=inject(ActivatedRoute);private readonly destroy=inject(DestroyRef);
  readonly moto=signal<MotoComercial|null>(null);readonly error=signal('');readonly aviso=signal('');readonly cargando=signal(false);readonly guardando=signal(false);
  readonly registros=signal<PaginaVentas|null>(null);readonly errorLista=signal('');readonly cargandoLista=signal(false);
  readonly tiendas=signal<{id:number;nombre:string}[]>([]);readonly nombre=nombreEstado;
  readonly estadosComprobante=['EN PROCESO','FINALIZADO','ANULADO','ANULAR'];
  readonly estadosMoto=['ENTREGADO','PENDIENTE RECOJO','ENVIADO','AGENDADO'];
  readonly estadosTramite=['PENDIENTE','EN PROGRESO','FINALIZADO','ELECTRICA'];
  readonly vendedores=['JORGE','HELY','DAVID','SIXTO','CRISTHIAN','MIGUEL','LUIS','BRUNO'];
  readonly formasPago=['EFECTIVO','TRANSFERENCIA','VISA','YAPE','DEPÓSITO','PLIN','TRANSFERENCIA / VISA','TRANSFERENCIA / EFECTIVO',
    'TRANSFERENCIA / YAPE','YAPE / TRANSFERENCIA / EFECTIVO','VISA / TRANSFERENCIA / EFECTIVO','TRANSFERENCIA / PLIN / VISA',
    'EFECTIVO / YAPE / TRANSFERENCIA','TRANSFERENCIA / EFECTIVO / VISA / YAPE','YAPE / TRANSFERENCIA / DEPÓSITO',
    'DEPÓSITO / TRANSFERENCIA / EFECTIVO','VISA / EFECTIVO','EFECTIVO / YAPE','YAPE / DEPÓSITO','YAPE / EFECTIVO / VISA',
    'VISA / DEPÓSITO','VISA / YAPE','DEPÓSITO / EFECTIVO'];
  readonly adjuntos=signal<{id?:number;nombre:string;tipo:string;tamano:number;file?:File;url:string}[]>([]);
  readonly errorAdjuntos=signal('');readonly cargandoAdjuntos=signal(false);readonly arrastrando=signal(false);
  private cargaAdjuntos=0;
  form=this.vacio();registroId:number|null=null;ventaConfirmada=false;solicitudId:number|null=null;tiendaId:number|null=null;pagoVerificado=false;
  filtros={buscar:'',desde:'',hasta:''};private clave=crypto.randomUUID();private version=0;private listaPendiente:number|null=null;
  constructor(){
    this.destroy.onDestroy(()=>{this.limpiarAdjuntos();this.cerrarConsulta();});
    this.cargarLista();
    if(this.auth.access()?.rolCodigo==='ADMIN')this.api.tiendas().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:v=>this.tiendas.set(v.filter(t=>t.tipo==='TIENDA')),error:e=>this.error.set(apiError(e))});
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{
      const id=Number(q.get('moto'));if(!Number.isSafeInteger(id)||id<=0)return;
      const solicitud=Number(q.get('solicitud'));this.solicitudId=Number.isSafeInteger(solicitud)&&solicitud>0?solicitud:null;
      this.nuevaUnidad(id);
      if(this.solicitudId){const origen=this.solicitudId;this.api.detalle(origen).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:s=>{if(this.solicitudId===origen&&s.motocicletaId===id)this.form.vendedor=s.solicitante.toUpperCase();},error:e=>this.error.set(apiError(e))});}
    });
  }
  private hoy(){const partes=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>partes.find(p=>p.type===k)?.value).join('-');}
  private vacio():DatosVenta{return {gar:'',observacion:'',estadoComprobante:'EN PROCESO',comprobanteActual:'',fecha:this.hoy(),cliente:'',precio:null,formaPago:'',detalle:'',telefono:'',vendedor:'',estadoMoto:'',regalos:'',estadoTramite:''};}
  private nuevaUnidad(id:number){this.limpiarAdjuntos();const version=++this.version;this.moto.set(null);this.error.set('');this.cargando.set(true);this.registroId=null;this.ventaConfirmada=false;this.clave=crypto.randomUUID();this.form=this.vacio();this.pagoVerificado=false;
    this.api.moto(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>{if(version===this.version){this.moto.set(m);this.cargando.set(false);}},error:e=>{if(version===this.version){this.error.set(apiError(e));this.cargando.set(false);}}});}
  cargarLista(pagina=0){if(this.cargandoLista()){this.listaPendiente=pagina;return;}this.cargandoLista.set(true);this.errorLista.set('');this.ventas.listar(this.filtros.buscar.trim(),this.filtros.desde,this.filtros.hasta,pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.registros.set(r);this.cargandoLista.set(false);this.actualizarListaPendiente();},error:e=>{this.errorLista.set(apiError(e));this.cargandoLista.set(false);this.actualizarListaPendiente();}});}
  private actualizarListaPendiente(){if(this.listaPendiente!==null){const pagina=this.listaPendiente;this.listaPendiente=null;this.cargarLista(pagina);}}
  readonly consulta=signal<RegistroVenta|null>(null);
  readonly archivosConsulta=signal<{id:number;nombre:string;tipo:string;tamano:number;url:string}[]>([]);
  readonly cargandoConsulta=signal(false);readonly errorConsulta=signal('');private versionConsulta=0;
  ver(r:RegistroVenta){
    this.cerrarConsulta();this.consulta.set(r);this.cargandoConsulta.set(true);const version=this.versionConsulta;
    this.ventas.adjuntos(r.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:lista=>{
      if(version!==this.versionConsulta)return;this.cargandoConsulta.set(false);this.archivosConsulta.set(lista.map(a=>({...a,url:''})));
      lista.forEach(a=>this.ventas.archivo(r.id,a.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:blob=>{
        if(version!==this.versionConsulta)return;this.archivosConsulta.update(items=>items.map(item=>item.id===a.id?{...item,url:URL.createObjectURL(blob)}:item));
      },error:()=>{if(version===this.versionConsulta)this.errorConsulta.set('No se pudo abrir un comprobante. Cierra y vuelve a consultar la venta.');}}));
    },error:e=>{if(version===this.versionConsulta){this.cargandoConsulta.set(false);this.errorConsulta.set(apiError(e));}}});
  }
  @HostListener('document:keydown.escape') cerrarConsulta(){
    ++this.versionConsulta;this.archivosConsulta().forEach(a=>{if(a.url)URL.revokeObjectURL(a.url);});this.archivosConsulta.set([]);this.consulta.set(null);this.cargandoConsulta.set(false);this.errorConsulta.set('');
  }
  editar(r:RegistroVenta){if(this.guardando())return;this.limpiarAdjuntos();this.cargarAdjuntos(r.id);const version=++this.version;this.registroId=r.id;this.solicitudId=r.solicitudId;this.ventaConfirmada=r.ventaId!==null;this.form={...r.datos,estadoComprobante:this.legible(r.datos.estadoComprobante),estadoMoto:this.legible(r.datos.estadoMoto),estadoTramite:this.legible(r.datos.estadoTramite)};this.pagoVerificado=false;this.error.set('');this.aviso.set('');this.moto.set(null);this.cargando.set(true);
    this.api.moto(r.motocicletaId).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>{if(version===this.version){this.moto.set(m);this.cargando.set(false);}},error:e=>{if(version===this.version){this.error.set(apiError(e));this.cargando.set(false);}}});}
  guardar(){const m=this.moto();if(!m||this.guardando()||this.cargando()||this.cargandoAdjuntos())return;this.error.set('');this.aviso.set('');
    const requeridos:[string,string][]=[['Comprobante de origen / GAR',this.form.gar],['Fecha',this.form.fecha],['Cliente',this.form.cliente],['Teléfono',this.form.telefono],['Vendedor',this.form.vendedor],['Forma de pago',this.form.formaPago],['Estado del comprobante',this.form.estadoComprobante],['Estado de la moto',this.form.estadoMoto],['Estado de trámite',this.form.estadoTramite]];
    const faltantes=requeridos.filter(([,v])=>!v.trim()).map(([k])=>k);if(!this.form.precio||this.form.precio<=0)faltantes.push('Precio de venta');
    if(faltantes.length){this.error.set('Completa los campos obligatorios: '+faltantes.join(', ')+'.');return;}
    const codigo=(s:string)=>s.trim().toUpperCase().replace(/\s+/g,'_');
    const datos={...this.form,estadoComprobante:codigo(this.form.estadoComprobante),estadoMoto:codigo(this.form.estadoMoto),estadoTramite:codigo(this.form.estadoTramite)};
    if(datos.estadoComprobante==='FINALIZADO'&&!this.ventaConfirmada&&!this.pagoVerificado){this.error.set('Confirma que verificaste el pago y el comprobante antes de finalizar.');return;}
    this.guardando.set(true);this.ventas.guardar(this.registroId,{claveGuardado:this.clave,motocicletaId:m.id,solicitudId:this.solicitudId,tiendaId:this.tiendaId,datos,pagoVerificado:this.pagoVerificado},this.adjuntos().flatMap(a=>a.file?[a.file]:[]),this.adjuntos().flatMap(a=>a.id?[a.id]:[])).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{
      this.guardando.set(false);this.cerrarRegistroGuardado();this.aviso.set(`Registro #${r.id} guardado. ${r.ventaId?'La venta quedó confirmada.':'El inventario conserva su disponibilidad.'}`);this.filtros={buscar:'',desde:'',hasta:''};this.cargarLista();
    },error:e=>{this.guardando.set(false);this.error.set(apiError(e));}});
  }
  salirSinGuardar(){if(this.guardando())return;this.cerrarRegistroGuardado();this.aviso.set('Saliste sin guardar cambios.');}
  private cerrarRegistroGuardado(){
    ++this.version;this.limpiarAdjuntos();this.moto.set(null);this.cargando.set(false);
    this.registroId=null;this.solicitudId=null;this.tiendaId=null;this.ventaConfirmada=false;this.pagoVerificado=false;
    this.form=this.vacio();this.clave=crypto.randomUUID();this.error.set('');
    void this.router.navigate([], {relativeTo:this.route,queryParams:{moto:null,solicitud:null},queryParamsHandling:'merge',replaceUrl:true});
  }
  elegirArchivos(event:Event){const input=event.target as HTMLInputElement;this.agregarArchivos(Array.from(input.files??[]));input.value='';}
  soltarArchivos(event:DragEvent){event.preventDefault();this.arrastrando.set(false);if(!this.guardando()&&!this.cargandoAdjuntos())this.agregarArchivos(Array.from(event.dataTransfer?.files??[]));}
  agregarArchivos(files:File[]){
    if(this.guardando()||this.cargandoAdjuntos())return;this.errorAdjuntos.set('');
    if(files.length+this.adjuntos().length>4){this.errorAdjuntos.set('Puedes adjuntar como máximo 4 archivos. Quita uno para agregar otro.');return;}
    if(files.some(f=>!['image/jpeg','image/png','application/pdf'].includes(f.type)||f.size===0||f.size>5*1024*1024)){this.errorAdjuntos.set('Elige imágenes JPG, PNG o PDF de hasta 5 MB por archivo.');return;}
    this.adjuntos.update(v=>[...v,...files.map(file=>({nombre:file.name,tipo:file.type,tamano:file.size,file,url:URL.createObjectURL(file)}))]);
  }
  quitarAdjunto(index:number){if(this.guardando()||this.cargandoAdjuntos())return;const a=this.adjuntos()[index];if(a?.url)URL.revokeObjectURL(a.url);this.adjuntos.update(v=>v.filter((_,i)=>i!==index));this.errorAdjuntos.set('');}
  descargarAdjunto(index:number){const a=this.adjuntos()[index];if(!a?.url)return;const link=document.createElement('a');link.href=a.url;link.download=a.nombre;link.click();}
  tamanoArchivo(bytes:number){return bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024))+' KB';}
  private limpiarAdjuntos(){this.cargaAdjuntos++;this.adjuntos().forEach(a=>{if(a.url)URL.revokeObjectURL(a.url);});this.adjuntos.set([]);this.errorAdjuntos.set('');this.cargandoAdjuntos.set(false);}
  reintentarAdjuntos(){if(this.registroId){this.limpiarAdjuntos();this.cargarAdjuntos(this.registroId);}}
  private cargarAdjuntos(id:number){const version=++this.cargaAdjuntos;this.cargandoAdjuntos.set(true);
    this.ventas.adjuntos(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:lista=>{
      if(version!==this.cargaAdjuntos)return;this.adjuntos.set(lista.map(a=>({...a,url:''})));this.cargandoAdjuntos.set(false);
      lista.forEach(a=>this.ventas.archivo(id,a.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:blob=>{
        if(version!==this.cargaAdjuntos)return;this.adjuntos.update(v=>v.map(item=>item.id===a.id?{...item,url:URL.createObjectURL(blob)}:item));
      },error:()=>{if(version===this.cargaAdjuntos)this.errorAdjuntos.set('No se pudo abrir un adjunto. Vuelve a abrir el registro para reintentar.');}}));
    },error:e=>{if(version===this.cargaAdjuntos){this.errorAdjuntos.set(apiError(e));/* No permitir guardar una lista incompleta que borraría adjuntos existentes. */}}});
  }
  legible(s:string){return s.replace(/_/g,' ');}
}

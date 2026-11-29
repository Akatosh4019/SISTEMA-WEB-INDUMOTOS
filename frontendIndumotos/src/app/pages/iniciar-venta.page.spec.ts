import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IniciarVentaPage } from './iniciar-venta.page';
import { AuthService } from '../core/auth.service';
const moto={id:2,marca:'Honda',modelo:'CB 190R',color:'Azul',chasis:'DEMO0002',numeroMotor:'MOTOR0002',dua:'DUA',itemDua:'2',ubicacion:'Tienda',preparacion:'ARMADA',disponibilidad:'DISPONIBLE',motivo:'Sin bloqueo',puedeSolicitar:true,solicitudPropiaActiva:false,actualizadoEn:null};
function preparar(){
 TestBed.configureTestingModule({imports:[IniciarVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTAS_REGISTRAR',permitido:true},{codigo:'TIENDA_CONSULTAR',permitido:true}]});
 const f=TestBed.createComponent(IniciarVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/ventas').flush({items:[],pagina:0,totalElementos:0});p.moto.set(moto);
 p.form={gar:'EB01-PRUEBA',observacion:'',estadoComprobante:'EN PROCESO',comprobanteActual:'',fecha:'2026-01-01',cliente:'Cliente ficticio',precio:7000,formaPago:'EFECTIVO',detalle:'',telefono:'999888777',vendedor:'SIXTO',estadoMoto:'PENDIENTE RECOJO',regalos:'',estadoTramite:'PENDIENTE'};
 return {f,p,http};
}
describe('Registro de ventas según el control de la empresa',()=>{
 it('guarda con los cuatro opcionales vacíos y actualiza la lista',()=>{
  const {f,p,http}=preparar();p.guardar();const req=http.expectOne('/api/v1/comercial/ventas');expect(req.request.method).toBe('POST');
  for(const campo of ['observacion','comprobanteActual','regalos','detalle'])expect(req.request.body.datos[campo]).toBe('');
  expect(req.request.body.datos.estadoComprobante).toBe('EN_PROCESO');expect(req.request.body.datos.estadoMoto).toBe('PENDIENTE_RECOJO');
  const r={id:7,motocicletaId:2,solicitudId:null,ventaId:null,registrador:'cristian',tienda:'Tienda',datos:req.request.body.datos,moto:{marca:'Honda',modelo:'CB 190R',color:'Azul',chasis:'DEMO0002',motor:'MOTOR0002',dua:'DUA',itemDua:'2'},creadoEn:'2026-11-29T15:00Z',actualizadoEn:'2026-11-29T15:00Z'};
  req.flush(r);http.expectOne(r=>r.url==='/api/v1/comercial/ventas').flush({items:[r],pagina:0,totalElementos:1});f.detectChanges();
  expect(f.nativeElement.textContent).toContain('Cliente ficticio');expect(p.aviso()).toContain('guardado');http.verify();
 });
 it('no envía el registro sin teléfono obligatorio',()=>{const {p,http}=preparar();p.form.telefono='';p.guardar();http.expectNone('/api/v1/comercial/ventas');expect(p.error()).toContain('Teléfono');http.verify();});
 it('no finaliza automáticamente por elegir el estado Finalizado',()=>{const {p,http}=preparar();p.form.estadoComprobante='FINALIZADO';p.guardar();http.expectNone('/api/v1/comercial/ventas');expect(p.error()).toContain('verificaste el pago');http.verify();});
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { IniciarVentaPage } from './iniciar-venta.page';
import { AuthService } from '../../../../core/auth/auth.service';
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
 it('guarda los archivos junto al registro y actualiza la lista',async()=>{
  const {f,p,http}=preparar();p.guardar();const req=http.expectOne('/api/v1/comercial/ventas');expect(req.request.method).toBe('POST');
  expect(req.request.body instanceof FormData).toBe(true);const datos=JSON.parse(await (req.request.body.get('entrada') as Blob).text()).datos;
  for(const campo of ['observacion','comprobanteActual','regalos','detalle'])expect(datos[campo]).toBe('');
  expect(datos.estadoComprobante).toBe('EN_PROCESO');expect(datos.estadoMoto).toBe('PENDIENTE_RECOJO');
  const r={id:7,motocicletaId:2,solicitudId:null,ventaId:null,registrador:'cristian',tienda:'Tienda',datos:datos,moto:{marca:'Honda',modelo:'CB 190R',color:'Azul',chasis:'DEMO0002',motor:'MOTOR0002',dua:'DUA',itemDua:'2'},creadoEn:'2026-11-29T15:00Z',actualizadoEn:'2026-11-29T15:00Z'};
  req.flush(r);http.expectOne('/api/v1/comercial/ventas/7/adjuntos').flush([]);http.expectOne(r=>r.url==='/api/v1/comercial/ventas').flush({items:[r],pagina:0,totalElementos:1});f.detectChanges();
  expect(f.nativeElement.textContent).toContain('Cliente ficticio');expect(p.aviso()).toContain('guardado');http.verify();
 });
 it('no envía el registro sin teléfono obligatorio',()=>{const {p,http}=preparar();p.form.telefono='';p.guardar();http.expectNone('/api/v1/comercial/ventas');expect(p.error()).toContain('Teléfono');http.verify();});
 it('no finaliza automáticamente por elegir el estado Finalizado',()=>{const {p,http}=preparar();p.form.estadoComprobante='FINALIZADO';p.guardar();http.expectNone('/api/v1/comercial/ventas');expect(p.error()).toContain('verificaste el pago');http.verify();});
 it('limita los adjuntos a cuatro y permite quitar uno',()=>{const {p,http}=preparar();const foto=new File(['foto'],'foto.png',{type:'image/png'});p.agregarArchivos([foto,foto,foto,foto]);expect(p.adjuntos()).toHaveLength(4);p.agregarArchivos([foto]);expect(p.adjuntos()).toHaveLength(4);expect(p.errorAdjuntos()).toContain('máximo 4');p.quitarAdjunto(1);expect(p.adjuntos()).toHaveLength(3);http.verify();});
 it('rechaza archivos vacíos y formatos no admitidos',()=>{const {p,http}=preparar();p.agregarArchivos([new File(['x'],'documento.exe',{type:'application/octet-stream'})]);expect(p.adjuntos()).toHaveLength(0);expect(p.errorAdjuntos()).toContain('JPG, PNG o PDF');http.verify();});
 it('envía el archivo binario en el mismo guardado',async()=>{const {p,http}=preparar();const archivo=new File(['%PDF-1.7'],'pago.pdf',{type:'application/pdf'});p.agregarArchivos([archivo]);p.guardar();const req=http.expectOne('/api/v1/comercial/ventas');expect(req.request.body.getAll('archivos')).toEqual([archivo]);req.flush({error:'Revisar'},{status:400,statusText:'Bad Request'});expect(p.adjuntos()[0].file).toBe(archivo);http.verify();});

});

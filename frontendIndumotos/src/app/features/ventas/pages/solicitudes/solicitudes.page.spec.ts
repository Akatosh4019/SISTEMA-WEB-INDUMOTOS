import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SolicitudesVentaPage } from './solicitudes.page';
import { AuthService } from '../../../../core/auth/auth.service';
describe('Solicitudes propias de Comercial',()=>{
 it('pide solo las propias y exige un motivo para cancelar',()=>{
 TestBed.configureTestingModule({imports:[SolicitudesVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'sixto',rolCodigo:'COMERCIAL',permisos:[{codigo:'VENTA_SOLICITAR',permitido:true}]});
 const f=TestBed.createComponent(SolicitudesVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes'&&r.params.get('vista')==='mis').flush({items:[],pagina:0,totalElementos:0});
 const s:any={id:2,estado:'PENDIENTE',solicitante:'sixto',moto:{marca:'RONCO',modelo:'CITY'}};p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/2').flush(s);http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
 p.prepararAccion('CANCELAR');p.confirmar();http.expectNone('/api/v1/comercial/solicitudes/2/cancelacion');expect(p.errorDetalle()).toContain('motivo');
 p.motivo='Elegí otra moto';p.confirmar();const req=http.expectOne('/api/v1/comercial/solicitudes/2/cancelacion');expect(req.request.body.motivo).toBe('Elegí otra moto');req.flush({...s,estado:'CANCELADA'});http.expectOne('/api/v1/comercial/solicitudes/2').flush({...s,estado:'CANCELADA'});
 http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([{estado:'CANCELADA',motivo:'Elegí otra moto',actor:'sixto',fecha:'2026-11-29T10:00:00Z'}]);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});expect(p.detalle()?.estado).toBe('CANCELADA');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();
 });
 it('muestra acciones y guarda una edición propia pendiente sin modificar la moto',()=>{
 TestBed.configureTestingModule({imports:[SolicitudesVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'sixto',rolCodigo:'COMERCIAL',permisos:[{codigo:'VENTA_SOLICITAR',permitido:true}]});
 const f=TestBed.createComponent(SolicitudesVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 const s:any={id:9,estado:'PENDIENTE',solicitante:'sixto',actualizadaEn:'2026-11-29T10:00:00Z',requiereArmado:false,observacion:'',moto:{id:1,marca:'RONCO',modelo:'CITY',color:'GRIS',chasis:'CHASIS1234'}};
 http.expectOne(r=>r.url.endsWith('/solicitudes')).flush({items:[s],pagina:0,totalElementos:1});f.detectChanges();
 expect(f.nativeElement.textContent).toContain('Editar');expect(f.nativeElement.textContent).toContain('Anular');
 p.iniciarOperacion(s,'EDITAR');p.guardarOperacion();expect(p.errorOperacion()).toContain('motivo');http.expectNone(r=>r.method==='PUT');
 p.edicionMotivo='Cliente pidió armado';p.edicionArmado=true;p.guardarOperacion();const req=http.expectOne('/api/v1/comercial/solicitudes/9');expect(req.request.method).toBe('PUT');expect(req.request.body.requiereArmado).toBe(true);expect(req.request.body.actualizadaEn).toBe(s.actualizadaEn);
 req.flush({...s,requiereArmado:true});http.expectOne(r=>r.url.endsWith('/solicitudes')).flush({items:[],pagina:0,totalElementos:0});expect(p.operacion()).toBeNull();
 expect(p.puedeEditar({...s,estado:'EN_ATENCION'})).toBe(false);expect(p.puedeEditar({...s,solicitante:'otro'})).toBe(false);http.verify();
 });
 it('registra la lectura al abrir como Facturación y muestra verificar sin copiar todo',()=>{
 TestBed.configureTestingModule({imports:[SolicitudesVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTA_ATENDER',permitido:true}]});
 const f=TestBed.createComponent(SolicitudesVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});
 const s:any={id:1,estado:'PENDIENTE',solicitante:'sixto',moto:{marca:'Honda',modelo:'CB 190R',color:'Azul',chasis:'COMPLETO0002'}};
 p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/1/vista').flush({...s,estado:'EN_ATENCION',vistaPor:'cristian',vistaEn:'2026-11-29T18:00:00Z'});
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/solicitudes/1/historial').flush([]);f.detectChanges();
 const texto=f.nativeElement.textContent;expect(texto).toContain('Vista por cristian');expect(texto).toContain('Verificar esta moto');expect(texto).not.toContain('Copiar datos de la moto');expect(texto).not.toContain('Iniciar atención');
 const link=f.nativeElement.querySelector('a[href*="chasis="]');expect(link.getAttribute('href')).toContain('COMPLETO0002');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();
 });


 it('Facturación decide desde el detalle y la venta va al Registro de ventas',()=>{
 TestBed.configureTestingModule({imports:[SolicitudesVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:9,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTA_ATENDER',permitido:true},{codigo:'VENTAS_REGISTRAR',permitido:true}]});
 const f=TestBed.createComponent(SolicitudesVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes'&&r.params.get('vista')==='equipo').flush({items:[],pagina:0,totalElementos:0});
 const s:any={id:5,motocicletaId:14,estado:'EN_ATENCION',solicitante:'mramos',moto:{id:14,marca:'RONCO',modelo:'CITY',color:'GRIS',chasis:'X1'}};
 p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/5/vista').flush(s);http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/solicitudes/5/historial').flush([]);
 f.detectChanges();http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));
 const venta=[...f.nativeElement.querySelectorAll('a')].find((a:HTMLAnchorElement)=>a.textContent?.includes('Registrar venta')) as HTMLAnchorElement;
 expect(venta.getAttribute('href')).toContain('/app/ventas/iniciar');expect(venta.getAttribute('href')).toContain('solicitud=5');expect(venta.getAttribute('href')).toContain('moto=14');
 expect(p.accionesFacturacion(s)).toEqual(['RECHAZAR']);
 expect(p.accionesFacturacion({...s,estado:'CANCELACION_SOLICITADA'})).toEqual(['ACEPTAR_CANCELACION','CONTINUAR']);
 expect(p.puedeRegistrarVenta({...s,estado:'CANCELACION_SOLICITADA'})).toBe(false);
 p.prepararAccion('RECHAZAR');p.confirmar();http.expectNone('/api/v1/comercial/solicitudes/5/atencion');expect(p.errorDetalle()).toContain('motivo');
 p.motivo='Moto reservada';p.confirmar();const req=http.expectOne('/api/v1/comercial/solicitudes/5/atencion');
 expect(req.request.body).toEqual({accion:'RECHAZAR',motivo:'Moto reservada'});
 });
 it('conserva datos e historial sin accesos operativos en solicitudes cerradas',()=>{
 TestBed.configureTestingModule({imports:[SolicitudesVentaPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:9,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTA_ATENDER',permitido:true},{codigo:'VENTAS_REGISTRAR',permitido:true}]});
 const f=TestBed.createComponent(SolicitudesVentaPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});
 for(const estado of ['CANCELADA','RECHAZADA','VENDIDA','CANCELACION_SOLICITADA']){
  p.detalle.set({id:2,estado,solicitante:'sixto',moto:{marca:'DAVEST',modelo:'SNAKE',color:'ROJO',chasis:'CHASIS-REAL'}} as any);f.detectChanges();
  expect(f.nativeElement.textContent).toContain('CHASIS-REAL');expect(f.nativeElement.textContent).toContain('Historial de la solicitud');
  expect(f.nativeElement.textContent).not.toContain('Verificar esta moto');expect(f.nativeElement.textContent).not.toContain('Registrar venta');
 }
 expect(p.puedeVerificarMoto({estado:'EN_ATENCION'} as any)).toBe(true);http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:204,statusText:'No Content'}));http.verify();
 });
});

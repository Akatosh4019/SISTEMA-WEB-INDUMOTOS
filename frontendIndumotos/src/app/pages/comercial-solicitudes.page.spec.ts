import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ComercialSolicitudesPage } from './comercial-solicitudes.page';
import { AuthService } from '../core/auth.service';
describe('Solicitudes propias de Comercial',()=>{
 it('pide solo las propias y exige un motivo para cancelar',()=>{
 TestBed.configureTestingModule({imports:[ComercialSolicitudesPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'sixto',rolCodigo:'COMERCIAL',permisos:[{codigo:'VENTA_SOLICITAR',permitido:true}]});
 const f=TestBed.createComponent(ComercialSolicitudesPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes'&&r.params.get('vista')==='mis').flush({items:[],pagina:0,totalElementos:0});
 const s:any={id:2,estado:'PENDIENTE',solicitante:'sixto',moto:{marca:'RONCO',modelo:'CITY'}};p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/2').flush(s);http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
 p.prepararAccion('CANCELAR');p.confirmar();http.expectNone('/api/v1/comercial/solicitudes/2/cancelacion');expect(p.errorDetalle()).toContain('motivo');
 p.motivo='Elegí otra moto';p.confirmar();const req=http.expectOne('/api/v1/comercial/solicitudes/2/cancelacion');expect(req.request.body.motivo).toBe('Elegí otra moto');req.flush({...s,estado:'CANCELADA'});http.expectOne('/api/v1/comercial/solicitudes/2').flush({...s,estado:'CANCELADA'});
 http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([{estado:'CANCELADA',motivo:'Elegí otra moto',actor:'sixto',fecha:'2026-11-29T10:00:00Z'}]);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});expect(p.detalle()?.estado).toBe('CANCELADA');http.verify();
 });
 it('registra la lectura al abrir como Facturación y muestra verificar sin copiar todo',()=>{
 TestBed.configureTestingModule({imports:[ComercialSolicitudesPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTA_ATENDER',permitido:true}]});
 const f=TestBed.createComponent(ComercialSolicitudesPage),p=f.componentInstance,http=TestBed.inject(HttpTestingController);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});
 const s:any={id:1,estado:'PENDIENTE',solicitante:'sixto',moto:{marca:'Honda',modelo:'CB 190R',color:'Azul',chasis:'COMPLETO0002'}};
 p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/1/vista').flush({...s,estado:'EN_ATENCION',vistaPor:'cristian',vistaEn:'2026-11-29T18:00:00Z'});
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/solicitudes/1/historial').flush([]);f.detectChanges();
 const texto=f.nativeElement.textContent;expect(texto).toContain('Vista por cristian');expect(texto).toContain('Verificar esta moto');expect(texto).not.toContain('Copiar datos de la moto');expect(texto).not.toContain('Iniciar atención');
 const link=f.nativeElement.querySelector('a[href*="chasis="]');expect(link.getAttribute('href')).toContain('COMPLETO0002');http.verify();
 });

});

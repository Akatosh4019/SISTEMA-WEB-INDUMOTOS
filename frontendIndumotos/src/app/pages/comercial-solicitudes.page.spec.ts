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
 const s:any={id:2,estado:'PENDIENTE',solicitante:'sixto',moto:{marca:'RONCO',modelo:'CITY'}};p.abrir(s);http.expectOne('/api/v1/comercial/solicitudes/2').flush(s);http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([]);
 p.prepararAccion('CANCELAR');p.confirmar();http.expectNone('/api/v1/comercial/solicitudes/2/cancelacion');expect(p.errorDetalle()).toContain('motivo');
 p.motivo='Elegí otra moto';p.confirmar();const req=http.expectOne('/api/v1/comercial/solicitudes/2/cancelacion');expect(req.request.body.motivo).toBe('Elegí otra moto');req.flush({...s,estado:'CANCELADA'});http.expectOne('/api/v1/comercial/solicitudes/2').flush({...s,estado:'CANCELADA'});
 http.expectOne('/api/v1/comercial/solicitudes/2/historial').flush([{estado:'CANCELADA',motivo:'Elegí otra moto',actor:'sixto',fecha:'2026-11-29T10:00:00Z'}]);
 http.expectOne(r=>r.url==='/api/v1/comercial/solicitudes').flush({items:[],pagina:0,totalElementos:0});expect(p.detalle()?.estado).toBe('CANCELADA');http.verify();
 });
});

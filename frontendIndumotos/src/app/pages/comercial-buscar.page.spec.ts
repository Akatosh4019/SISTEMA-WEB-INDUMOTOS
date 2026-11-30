import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ComercialBuscarPage } from './comercial-buscar.page';
import { AuthService } from '../core/auth.service';
const moto={id:1,marca:'RONCO',modelo:'CITY',color:'GRIS',chasis:'PRUEBA1234',numeroMotor:'MOTOR',dua:'DUA',itemDua:'1',ubicacion:'Almacén',preparacion:'EN_CAJA',disponibilidad:'DISPONIBLE',motivo:'Sin bloqueo',puedeSolicitar:true,solicitudPropiaActiva:false,actualizadoEn:null};
function preparar(){TestBed.configureTestingModule({imports:[ComercialBuscarPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'sixto',rolCodigo:'COMERCIAL',permisos:[{codigo:'VENTA_SOLICITAR',permitido:true}]});
 const f=TestBed.createComponent(ComercialBuscarPage);const http=TestBed.inject(HttpTestingController);f.detectChanges();http.expectOne('/api/v1/comercial/ubicaciones').flush([{id:1,nombre:'Almacén Puruchuco'}]);http.expectOne('/api/v1/comercial/opciones').flush([{marca:'RONCO',modelo:'CITY',color:'GRIS'},{marca:'ARMOT',modelo:'MORA 300',color:'NEGRO VERDE'}]);return {f,http,p:f.componentInstance};}
describe('Buscador comercial',()=>{
 it('filtra los modelos al escribir y consulta solamente al pulsar Buscar',async()=>{const {f,http,p}=preparar();await f.whenStable();
 const campo=f.nativeElement.querySelectorAll('app-opcion-buscable')[1];const input:HTMLInputElement=campo.querySelector('input');
 input.dispatchEvent(new FocusEvent('focus'));f.detectChanges();expect(campo.querySelectorAll('[role=option]')).toHaveLength(2);
 input.value='mora';input.dispatchEvent(new Event('input'));f.detectChanges();expect(campo.querySelectorAll('[role=option]')).toHaveLength(1);
 input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));f.detectChanges();await f.whenStable();
 expect(p.filtros.modelo).toBe('MORA 300');http.expectNone(r=>r.url.endsWith('/motos'));
 p.buscar();http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('modelo')==='MORA 300').flush({items:[],pagina:0,totalElementos:0});
 f.detectChanges();expect(f.nativeElement.textContent).toContain('No hay coincidencias');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('oculta filtros al inicio y envía ubicación al buscar',()=>{const {f,http,p}=preparar();
 expect(p.filtrosAbiertos()).toBe(false);expect(f.nativeElement.querySelector('#filtros-motos').hidden).toBe(true);
 f.nativeElement.querySelector('.filter-toggle').click();f.detectChanges();expect(f.nativeElement.querySelector('#filtros-motos').hidden).toBe(false);
 p.filtros.ubicacionId='1';p.buscar();http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('ubicacionId')==='1').flush({items:[],pagina:0,totalElementos:0});http.verify();});
 it('ofrece solamente las combinaciones registradas de la marca elegida',()=>{const {p,http}=preparar();
 expect(p.marcas()).toEqual(['RONCO','ARMOT']);expect(p.modelos()).not.toContain('AGGRESSOR 200X');
 p.filtros.modelo='CITY';p.filtros.color='GRIS';p.cambiarMarca('ARMOT');expect(p.filtros.modelo).toBe('');expect(p.filtros.color).toBe('');expect(p.modelos()).toEqual(['MORA 300']);expect(p.colores()).toEqual(['NEGRO VERDE']);
 p.filtros.marca='RONCO';expect(p.modelos()).toEqual(['CITY']);expect(p.colores()).toEqual(['GRIS']);http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('consulta por chasis sin exigir marca, modelo ni color',()=>{const {f,http,p}=preparar();p.buscar();http.expectNone(r=>r.url.endsWith('/motos'));p.filtros.chasis='1234';p.buscar();
 http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('chasis')==='1234'&&r.params.get('marca')==='').flush({items:[moto,{...moto,id:2,chasis:'OTRO1234',puedeSolicitar:false,disponibilidad:'VENDIDA'}],pagina:0,totalElementos:2});f.detectChanges();
 expect(f.nativeElement.textContent).toContain('En caja');expect(f.nativeElement.textContent).toContain('Vendida');expect([...f.nativeElement.querySelectorAll('button')].filter((e:any)=>e.textContent.includes('Solicitar para venta'))).toHaveLength(1);http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('envía la unidad elegida y actualiza la consulta al confirmar',()=>{const {http,p}=preparar();p.filtros.marca='RONCO';p.abrir(moto,true);p.requiereArmado=true;p.enviar();
 const req=http.expectOne('/api/v1/comercial/solicitudes');expect(req.request.body).toEqual({motocicletaId:1,requiereArmado:true,observacion:''});req.flush({id:7});
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[],pagina:0,totalElementos:0});expect(p.aviso()).toContain('#7');expect(p.seleccion()).toBeNull();http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('conserva el formulario si la unidad dejó de estar disponible',()=>{const {http,p}=preparar();p.filtros.marca='RONCO';p.abrir(moto,true);p.enviar();http.expectOne('/api/v1/comercial/solicitudes').flush({error:'La moto ya no está disponible'},{status:409,statusText:'Conflict'});
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[],pagina:0,totalElementos:0});expect(p.seleccion()?.id).toBe(1);expect(p.errorDetalle()).toContain('disponible');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('mantiene Disponible y oculta solicitar si ya tiene una solicitud activa propia',()=>{const {f,http,p}=preparar();p.filtros.marca='RONCO';p.buscar();
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[{...moto,solicitudPropiaActiva:true}],pagina:0,totalElementos:1});f.detectChanges();
 expect(f.nativeElement.textContent).toContain('Disponible');expect(f.nativeElement.textContent).toContain('Ver mi solicitud');expect([...f.nativeElement.querySelectorAll('button')].filter((e:any)=>e.textContent.includes('Solicitar para venta'))).toHaveLength(0);
 p.abrir({...moto,solicitudPropiaActiva:true},true);p.enviar();http.expectNone('/api/v1/comercial/solicitudes');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});

 it('explica por qué no se permite ensamblar una moto ya armada o sin confirmar',()=>{const {p,http}=preparar();expect(p.motivoEnsamblaje({...moto,preparacion:'ARMADA'})).toContain('ya está armada');expect(p.motivoEnsamblaje({...moto,preparacion:'SIN_CONFIRMAR'})).toContain('Primero confirma');expect(p.motivoEnsamblaje({...moto,armadoPendiente:true})).toContain('pedido de armado activo');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});

});

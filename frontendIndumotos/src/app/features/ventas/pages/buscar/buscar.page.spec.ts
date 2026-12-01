import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EdicionEnsamblajeStore } from '../../data/edicion-ensamblaje.store';
import { Router, provideRouter } from '@angular/router';
import { BuscarMotosPage } from './buscar.page';
import { AuthService } from '../../../../core/auth/auth.service';
const moto={id:1,marca:'RONCO',modelo:'CITY',color:'GRIS',chasis:'PRUEBA1234',numeroMotor:'MOTOR',dua:'DUA',itemDua:'1',ubicacion:'Almacén',preparacion:'EN_CAJA',disponibilidad:'DISPONIBLE',motivo:'Sin bloqueo',puedeSolicitar:true,solicitudPropiaActiva:false,actualizadoEn:null};
function preparar(){TestBed.configureTestingModule({imports:[BuscarMotosPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
 TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'sixto',rolCodigo:'COMERCIAL',permisos:[{codigo:'VENTA_SOLICITAR',permitido:true}]});
 const f=TestBed.createComponent(BuscarMotosPage);const http=TestBed.inject(HttpTestingController);f.detectChanges();http.expectOne('/api/v1/comercial/ubicaciones').flush([{id:1,nombre:'Almacén Puruchuco'}]);http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[],pagina:0,totalElementos:0});http.expectOne('/api/v1/comercial/opciones').flush([{marca:'RONCO',modelo:'CITY',color:'GRIS'},{marca:'ARMOT',modelo:'MORA 300',color:'NEGRO VERDE'}]);return {f,http,p:f.componentInstance};}
describe('Buscador comercial',()=>{
 it('filtra las opciones al escribir y busca automáticamente al elegir el modelo',async()=>{const {f,http,p}=preparar();await f.whenStable();
 const campo=f.nativeElement.querySelectorAll('app-opcion-buscable')[1];const input:HTMLInputElement=campo.querySelector('input');
 input.dispatchEvent(new FocusEvent('focus'));f.detectChanges();expect(campo.querySelectorAll('[role=option]')).toHaveLength(2);
 input.value='mora';input.dispatchEvent(new Event('input'));f.detectChanges();expect(campo.querySelectorAll('[role=option]')).toHaveLength(1);
 input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));f.detectChanges();await f.whenStable();
 expect(p.filtros.modelo).toBe('MORA 300');http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('modelo')==='MORA 300').flush({items:[],pagina:0,totalElementos:0});
 f.detectChanges();expect(f.nativeElement.textContent).toContain('No hay coincidencias');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('oculta filtros al inicio y envía ubicación al buscar',()=>{const {f,http,p}=preparar();
 expect(p.filtrosAbiertos()).toBe(false);expect(f.nativeElement.querySelector('#filtros-motos').hidden).toBe(true);
 f.nativeElement.querySelector('.filter-toggle').click();f.detectChanges();expect(f.nativeElement.querySelector('#filtros-motos').hidden).toBe(false);
 p.filtros.ubicacionId='1';p.buscar();http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('ubicacionId')==='1').flush({items:[],pagina:0,totalElementos:0});http.verify();});
 it('ofrece solamente las combinaciones registradas de la marca elegida',()=>{const {p,http}=preparar();
 expect(p.marcas()).toEqual(['RONCO','ARMOT']);expect(p.modelos()).not.toContain('AGGRESSOR 200X');
 p.filtros.modelo='CITY';p.filtros.color='GRIS';p.cambiarMarca('ARMOT');expect(p.filtros.modelo).toBe('');expect(p.filtros.color).toBe('');expect(p.modelos()).toEqual(['MORA 300']);expect(p.colores()).toEqual(['NEGRO VERDE']);http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('marca')==='ARMOT').flush({items:[],pagina:0,totalElementos:0});
 p.filtros.marca='RONCO';expect(p.modelos()).toEqual(['CITY']);expect(p.colores()).toEqual(['GRIS']);http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('consulta por chasis sin exigir marca, modelo ni color',()=>{const {f,http,p}=preparar();p.filtros.chasis='1234';p.buscar();
 http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('chasis')==='1234'&&r.params.get('marca')==='').flush({items:[moto,{...moto,id:2,chasis:'OTRO1234',puedeSolicitar:false,disponibilidad:'VENDIDA'}],pagina:0,totalElementos:2});f.detectChanges();
 expect(f.nativeElement.textContent).toContain('En caja');expect(f.nativeElement.textContent).toContain('Vendida');expect([...f.nativeElement.querySelectorAll('button')].filter((e:any)=>e.textContent.includes('Solicitar para venta'))).toHaveLength(1);http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('envía la unidad elegida y actualiza la consulta al confirmar',()=>{const {http,p}=preparar();p.filtros.marca='RONCO';p.abrir(moto,true);p.requiereArmado=true;p.enviar();
 const req=http.expectOne('/api/v1/comercial/solicitudes');expect(req.request.body).toEqual({motocicletaId:1,requiereArmado:true,observacion:''});req.flush({id:7});
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[],pagina:0,totalElementos:0});expect(p.aviso()).toContain('#7');expect(p.seleccion()).toBeNull();http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('conserva el formulario si la unidad dejó de estar disponible',()=>{const {http,p}=preparar();p.filtros.marca='RONCO';p.abrir(moto,true);p.enviar();http.expectOne('/api/v1/comercial/solicitudes').flush({error:'La moto ya no está disponible'},{status:409,statusText:'Conflict'});
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[],pagina:0,totalElementos:0});expect(p.seleccion()?.id).toBe(1);expect(p.errorDetalle()).toContain('disponible');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});
 it('mantiene Disponible y oculta solicitar si ya tiene una solicitud activa propia',()=>{const {f,http,p}=preparar();p.filtros.marca='RONCO';p.buscar();
 http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({items:[{...moto,solicitudPropiaActiva:true}],pagina:0,totalElementos:1});f.detectChanges();
 expect(f.nativeElement.textContent).toContain('En almacén');expect(f.nativeElement.textContent).toContain('Ver mi solicitud');expect([...f.nativeElement.querySelectorAll('button')].filter((e:any)=>e.textContent.includes('Solicitar para venta'))).toHaveLength(0);
 p.abrir({...moto,solicitudPropiaActiva:true},true);p.enviar();http.expectNone('/api/v1/comercial/solicitudes');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});

 it('explica por qué no se permite ensamblar una moto ya armada o sin confirmar',()=>{const {p,http}=preparar();expect(p.motivoEnsamblaje({...moto,preparacion:'ARMADA'})).toContain('ya está armada');expect(p.motivoEnsamblaje({...moto,preparacion:'SIN_CONFIRMAR'})).toContain('Primero confirma');expect(p.motivoEnsamblaje({...moto,armadoPendiente:true})).toContain('pedido de armado activo');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:404,statusText:'Not Found'}));http.verify();});

 it('carga el inventario automáticamente y lo repone al limpiar',()=>{
  TestBed.configureTestingModule({imports:[BuscarMotosPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
  TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[]});
  const f=TestBed.createComponent(BuscarMotosPage),http=TestBed.inject(HttpTestingController),p=f.componentInstance;
  http.expectOne('/api/v1/comercial/ubicaciones').flush([]);http.expectOne('/api/v1/comercial/opciones').flush([]);
  http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('marca')==='').flush({items:[moto],pagina:0,totalElementos:1});
  expect(p.resultado()?.totalElementos).toBe(1);p.filtros.marca='RONCO';p.limpiar();http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('marca')==='').flush({items:[moto],pagina:0,totalElementos:1});http.verify();
 });

 it('muestra En almacén solo para motos en caja disponibles sin ocultar ventas o bloqueos',()=>{const {p,http}=preparar();expect(p.estadoVisible(moto)).toBe('En almacén');expect(p.estadoVisible({...moto,disponibilidad:'VENDIDA'})).toBe('Vendida');expect(p.estadoVisible({...moto,preparacion:'ARMADA'})).toBe('Disponible');expect(p.estadoVisible({...moto,disponibilidad:'BLOQUEADA'})).toBe('Bloqueada');http.verify();});

 it('presenta el estado en bloques claros y solo muestra motivos si hay impedimentos',()=>{const {p,f,http}=preparar();p.abrir(moto);f.detectChanges();const panel=f.nativeElement.querySelector('.moto-situation');expect(panel.textContent).toContain('En almacén');expect(panel.textContent).toContain('En caja y disponible');expect(panel.textContent).not.toContain('Preparación');expect(panel.querySelector('.state-reason')).toBeNull();p.abrir({...moto,disponibilidad:'BLOQUEADA',motivo:'Diferencia de chasis'});f.detectChanges();expect(f.nativeElement.querySelector('.state-reason').textContent).toContain('Diferencia de chasis');http.match(r=>r.url.endsWith('/imagen')).forEach(r=>r.flush(null,{status:204,statusText:'No Content'}));http.verify();});

 it('no presenta una orientación de filtros como error al entrar con backend anterior',()=>{
  TestBed.configureTestingModule({imports:[BuscarMotosPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
  TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[]});
  const f=TestBed.createComponent(BuscarMotosPage),http=TestBed.inject(HttpTestingController),p=f.componentInstance;
  http.expectOne('/api/v1/comercial/ubicaciones').flush([]);http.expectOne('/api/v1/comercial/opciones').flush([]);
  http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({error:'Selecciona un filtro o escribe el chasis para buscar.'},{status:400,statusText:'Bad Request'});
  f.detectChanges();expect(p.error()).toBe('');expect(f.nativeElement.querySelector('.error')).toBeNull();
  p.buscar();http.expectOne(r=>r.url==='/api/v1/comercial/motos').flush({error:'Error al consultar inventario'},{status:500,statusText:'Internal Server Error'});expect(p.error()).toContain('No se pudo completar la operación');http.verify();
 });

 it.each(['COMERCIAL','FACTURACION','ALMACEN','INVENTARIOS','ADMIN'])('muestra diez motos por página al entrar como %s',(rol)=>{
  TestBed.configureTestingModule({imports:[BuscarMotosPage],providers:[provideHttpClient(),provideHttpClientTesting(),provideRouter([])]});
  TestBed.inject(AuthService).access.set({usuarioId:3,nombreUsuario:'cristian',rolCodigo:rol,permisos:[]});
  const f=TestBed.createComponent(BuscarMotosPage),http=TestBed.inject(HttpTestingController),p=f.componentInstance;
  http.expectOne('/api/v1/comercial/ubicaciones').flush([]);http.expectOne('/api/v1/comercial/opciones').flush([]);
  const motos=Array.from({length:25},(_,i)=>({...moto,id:i+29,chasis:'REAL'+i}));
  http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('pagina')==='0').flush({items:motos.slice(0,10),pagina:0,totalElementos:25});
  expect(p.resultado()?.items).toHaveLength(10);expect(p.totalPaginas()).toBe(3);
  http.expectNone(r=>r.url==='/api/v1/comercial/motos');
  p.irPagina(2);http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('pagina')==='2').flush({items:motos.slice(20),pagina:2,totalElementos:25});
  expect(p.resultado()?.items).toHaveLength(5);expect(p.resultado()?.pagina).toBe(2);expect(p.busy()).toBe(false);http.verify();
 });

 it('elige una unidad para la edición y vuelve sin modificar el pedido',()=>{const {p,http}=preparar();const auth=TestBed.inject(AuthService);auth.access.set({...auth.access()!,permisos:[{codigo:'VENTA_ATENDER',permitido:true}]});const store=TestBed.inject(EdicionEnsamblajeStore);store.guardar({pedido:{id:5,motocicletaId:99} as any,mecanico:'MOISES',observacion:'Nota conservada',motivo:'Corregir',moto:null});p.pedidoSeleccion.set(5);const navegar=vi.spyOn(TestBed.inject(Router),'navigate').mockResolvedValue(true);p.elegirParaPedido(moto);expect(store.leer(5)?.moto?.id).toBe(moto.id);expect(store.leer(5)?.observacion).toBe('Nota conservada');expect(navegar).toHaveBeenCalledWith(['/app/ventas/ensamblaje'],{queryParams:{editarPedido:5}});http.expectNone(r=>r.method==='PUT');store.limpiar();http.verify();});

 it('ofrece cinco números y limita la navegación a las trece páginas',()=>{
  const {p,http,f}=preparar();p.resultado.set({items:[],pagina:0,totalElementos:125});f.detectChanges();
  expect(p.paginasVisibles()).toEqual([0,1,2,3,4]);expect(f.nativeElement.textContent).toContain('Página 1 de 13');
  expect(f.nativeElement.querySelector('[aria-current="page"]').textContent.trim()).toBe('1');
  p.irPagina(-1);p.irPagina(13);http.expectNone(r=>r.url==='/api/v1/comercial/motos');
  p.filtros.marca='RONCO';p.irPagina(12);http.expectOne(r=>r.url==='/api/v1/comercial/motos'&&r.params.get('pagina')==='12'&&r.params.get('marca')==='RONCO').flush({items:[],pagina:12,totalElementos:125});
  expect(p.paginasVisibles()).toEqual([8,9,10,11,12]);f.detectChanges();expect(f.nativeElement.querySelector('[aria-label="Página siguiente"]').disabled).toBe(true);http.verify();
 });
 it('aplica marca, modelo, color y ubicación desde la primera página y descarta respuestas anteriores',()=>{
  const {p,http}=preparar();p.resultado.set({items:[],pagina:12,totalElementos:125});
  p.cambiarMarca('RONCO');const anterior=http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('marca')==='RONCO'&&r.params.get('pagina')==='0');
  p.cambiarModelo('CITY');expect(anterior.cancelled).toBe(true);
  http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('marca')==='RONCO'&&r.params.get('modelo')==='CITY'&&r.params.get('color')==='').flush({items:[moto],pagina:0,totalElementos:1});
  p.cambiarColor('GRIS');http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('color')==='GRIS'&&r.params.get('modelo')==='CITY').flush({items:[moto],pagina:0,totalElementos:1});
  p.cambiarUbicacion('1');http.expectOne(r=>r.url.endsWith('/motos')&&r.params.get('ubicacionId')==='1'&&r.params.get('color')==='GRIS'&&r.params.get('pagina')==='0').flush({items:[moto],pagina:0,totalElementos:1});
  expect(p.resultado()?.items).toEqual([moto]);expect(p.busy()).toBe(false);http.verify();
 });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UsuariosPage } from './usuarios.page';
import { AuthService } from '../../../../core/auth/auth.service';

describe('UsuariosPage', () => {
  it('muestra todas las cuentas por páginas y actualiza el filtro al escribir', async () => {
    TestBed.configureTestingModule({imports:[UsuariosPage],providers:[provideHttpClient(),provideHttpClientTesting()]});
    const fixture = TestBed.createComponent(UsuariosPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await new Promise(resolve => setTimeout(resolve, 300));
    http.expectOne(req => req.url === '/api/v1/usuarios' && req.params.get('pagina') === '0'
      && req.params.get('buscar') === '').flush({items:[{id:1,nombreCompleto:'Ana',nombreUsuario:'ana',rolCodigo:'ALMACEN',estado:'ACTIVO'}],pagina:0,tamano:10,totalElementos:11});
    const page = fixture.componentInstance;
    expect(page.totalPaginas(page.cuentas()!)).toBe(2);
    page.irPagina(1); await new Promise(resolve => setTimeout(resolve, 300));
    http.expectOne(req => req.params.get('pagina') === '1').flush({items:[{id:2,nombreCompleto:'Beto',nombreUsuario:'beto',rolCodigo:'INVENTARIOS',estado:'ACTIVO'}],pagina:1,tamano:10,totalElementos:11});
    page.busqueda='ana'; page.buscar(); await new Promise(resolve => setTimeout(resolve, 300));
    http.expectOne(req => req.params.get('pagina') === '0' && req.params.get('buscar') === 'ana')
      .flush({items:[{id:1,nombreCompleto:'Ana',nombreUsuario:'ana',rolCodigo:'ALMACEN',estado:'ACTIVO'}],pagina:0,tamano:10,totalElementos:1});
    expect(page.cuentas()?.items.map(c => c.nombreUsuario)).toEqual(['ana']);
    http.verify();
  });

  it('pide una sede al crear personal comercial y la envía con la cuenta', async () => {
    TestBed.configureTestingModule({imports:[UsuariosPage],providers:[provideHttpClient(),provideHttpClientTesting()]});
    TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'admin',rolCodigo:'ADMIN',
      permisos:[{codigo:'USUARIOS_CREAR',permitido:true},{codigo:'COMPANIA_CONSULTAR',permitido:true}]});
    const fixture=TestBed.createComponent(UsuariosPage);
    const http=TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/v1/usuarios/roles').flush([
      {codigo:'ALMACEN',nombre:'Almacén',descripcion:null,requiereTienda:false},
      {codigo:'COMERCIAL',nombre:'Comercial',descripcion:null,requiereTienda:true},
      {codigo:'SUPERVISOR',nombre:'Supervisor de tienda',descripcion:'Rol creado en Roles y permisos',requiereTienda:false}]);
    http.expectOne('/api/v1/ubicaciones').flush([{id:4,nombre:'Puruchuco',tipo:'TIENDA'},
      {id:5,nombre:'Almacén',tipo:'ALMACEN'}]);
    await new Promise(resolve=>setTimeout(resolve,300));
    http.expectOne(req=>req.url==='/api/v1/usuarios').flush({items:[],pagina:0,tamano:10,totalElementos:0});
    const page=fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('#nuevoTitulo')).toBeNull();
    page.abrirNuevo();
    fixture.detectChanges();
    const opciones=[...fixture.nativeElement.querySelectorAll('#rol option')].map((o: HTMLOptionElement)=>o.textContent!.trim());
    expect(opciones).toEqual(['Almacén','Comercial','Supervisor de tienda']);
    await fixture.whenStable();
    page.form={tipoDocumento:'DNI',documento:'27427864',nombreCompleto:'Ana Lima',nombreUsuario:'ana',telefono:'987654321',correo:'ana.lima@gmail.com',rolCodigo:'COMERCIAL',tiendaId:null,clave:'Clave-Temporal123',sedes:[],sedePrincipalId:null};
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#sedesNuevo')).not.toBeNull();
    page.guardar();
    expect(page.error()).toContain('tienda donde trabaja');
    page.form.tiendaId=4;
    page.guardar();
    const request=http.expectOne('/api/v1/usuarios');
    expect(request.request.body.tiendaId).toBe(4);
    request.flush({id:9,nombreCompleto:'Ana Lima',nombreUsuario:'ana',rolCodigo:'COMERCIAL'});
    await new Promise(resolve=>setTimeout(resolve,300));
    http.expectOne(req=>req.url==='/api/v1/usuarios').flush({items:[],pagina:0,tamano:10,totalElementos:0});
    http.expectOne('/api/v1/solicitudes-acceso').flush([]);
    http.verify();
  });

  it('restablece la contraseña solo si cumple la política y tras confirmar', () => {
    TestBed.configureTestingModule({imports:[UsuariosPage],providers:[provideHttpClient(),provideHttpClientTesting()]});
    TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'admin',rolCodigo:'ADMIN',permisos:[{codigo:'USUARIOS_CREAR',permitido:true}]});
    const page=TestBed.createComponent(UsuariosPage).componentInstance;
    const http=TestBed.inject(HttpTestingController);
    page.detalle.set({id:7,nombreCompleto:'Jorge Flores',nombreUsuario:'jflores',rolCodigo:'ENSAMBLAJE',rolNombre:'Ensamblaje',estado:'ACTIVO',
      tiendaNombre:null,creadoEn:'',actualizadoEn:'',permisosEfectivos:[],excepciones:[],ultimoCambioEstado:null});
    page.claveTemporal='Indumotos2026'; page.alEscribirTemporal();
    page.restablecerClave();
    expect(page.errorClave()).toContain('no cumple');
    expect(page.reglasDe(page.claveTemporal).find(r=>r.clave==='simbolo')?.ok).toBe(false);
    page.generarClaveTemporal();
    expect(page.reglasCumplidas()).toBe(page.reglasTemporal().length); // cumple todas, incluida la de datos personales
    expect(page.verTemporal()).toBe(true);
    page.restablecerClave();
    expect(page.confirmandoClave()).toBe(true); // primer clic: pide confirmar
    http.expectNone('/api/v1/usuarios/7/clave');
    const temporal=page.claveTemporal;
    page.restablecerClave();
    const req=http.expectOne('/api/v1/usuarios/7/clave');
    expect(req.request.body).toEqual({clave:temporal});
    req.flush(null,{status:204,statusText:'No Content'});
    expect(page.mensajeClave()).toContain('deberá cambiarla');
    expect(page.claveTemporal).toBe('');
    expect(page.esCompartida('VITRINA')).toBe(true);
  });
});

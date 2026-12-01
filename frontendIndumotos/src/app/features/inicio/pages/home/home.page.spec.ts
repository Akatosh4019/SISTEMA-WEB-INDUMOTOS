import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { HomePage } from './home.page';
import { AuthService } from '../../../../core/auth/auth.service';
import { InicioApi } from '../../data/inicio.api';

describe('Inicio de Comercial',()=>{
 it('ofrece las cuatro tareas con destinos claros y sin acceso a Inventario',()=>{
  const perfil=signal({rolCodigo:'COMERCIAL',nombreUsuario:'mateo'});
  TestBed.configureTestingModule({imports:[HomePage],providers:[provideRouter([]),{provide:AuthService,useValue:{access:perfil,can:()=>true,username:()=> 'mateo'}},{provide:InicioApi,useValue:{perfil:()=>of({nombreCompleto:'Mateo Pérez',nombreUsuario:'mateo'})}}]});
  const f=TestBed.createComponent(HomePage);f.detectChanges();
  expect(f.componentInstance.actions().map(a=>a.route)).toEqual(['/app/ventas/buscar','/app/ventas/solicitudes','/app/solicitudes','/app/seguimiento']);
  expect(f.nativeElement.querySelectorAll('.action-card').length).toBe(4);
  expect(f.nativeElement.textContent).not.toContain('Inventario de motocicletas');
  expect(f.nativeElement.querySelector('h1').textContent).toContain('Mateo');
  f.destroy();
 });
 it('muestra las seis tareas de Facturación y conserva Inventario para diferencias',()=>{
  const permitidos=new Set(['VENTA_ATENDER','VENTAS_REGISTRAR','COMERCIAL_BUSCAR','SOLICITUDES_CONSULTAR','DISPONIBILIDAD_CONSULTAR']);
  TestBed.configureTestingModule({imports:[HomePage],providers:[provideRouter([]),{provide:AuthService,useValue:{access:signal({rolCodigo:'FACTURACION',nombreUsuario:'cristian'}),can:(p:string)=>permitidos.has(p),username:()=> 'cristian'}},{provide:InicioApi,useValue:{perfil:()=>of({nombreCompleto:'Cristian',nombreUsuario:'cristian'})}}]});
  const f=TestBed.createComponent(HomePage);f.detectChanges();
  expect(f.componentInstance.actions().map(a=>a.route)).toEqual(['/app/inventario','/app/ventas/buscar','/app/ventas/solicitudes','/app/ventas/iniciar','/app/ventas/ensamblaje','/app/solicitudes']);
  expect(f.nativeElement.querySelectorAll('.action-card').length).toBe(6);
  expect(f.nativeElement.textContent).toContain('Inventario');
  permitidos.delete('VENTAS_REGISTRAR');f.destroy();
 });

 it('ordena las siete tareas de Almacén como el menú y respeta los permisos',()=>{
  const perfil=signal({rolCodigo:'ALMACEN',nombreUsuario:'moises'});
  let permitidos=new Set(['INVENTARIO_CONSULTAR','LLEGADAS_REGISTRAR','COMERCIAL_BUSCAR','PREPARACION_ACTUALIZAR','SOLICITUDES_CONSULTAR','UBICACIONES_CONSULTAR']);
  TestBed.configureTestingModule({imports:[HomePage],providers:[provideRouter([]),{provide:AuthService,useValue:{access:perfil,can:(p:string)=>permitidos.has(p),username:()=> 'moises'}},{provide:InicioApi,useValue:{perfil:()=>of({nombreCompleto:'Moises',nombreUsuario:'moises'})}}]});
  const f=TestBed.createComponent(HomePage);f.detectChanges();
  expect(f.componentInstance.actions().map(a=>a.route)).toEqual(['/app/inventario','/app/llegadas','/app/ventas/buscar','/app/ventas/ensamblaje','/app/solicitudes','/app/seguimiento','/app/ubicaciones']);
  expect(f.nativeElement.querySelectorAll('.action-card').length).toBe(7);expect(f.componentInstance.inicioOperativo()).toBe(true);
  permitidos=new Set(['LLEGADAS_REGISTRAR']);perfil.set({...perfil()});f.detectChanges();
  expect(f.componentInstance.actions().map(a=>a.route)).toEqual(['/app/llegadas']);f.destroy();
 });
 it('completa Inventarios en orden y con tres columnas sin duplicar accesos',()=>{
  const permitidos=new Set(['INVENTARIO_CONSULTAR','FICHAS_REGISTRAR','COMERCIAL_BUSCAR','PREPARACION_ACTUALIZAR','UBICACIONES_CONSULTAR']);
  TestBed.configureTestingModule({imports:[HomePage],providers:[provideRouter([]),{provide:AuthService,useValue:{access:signal({rolCodigo:'INVENTARIOS',nombreUsuario:'miguel'}),can:(p:string)=>permitidos.has(p),username:()=> 'miguel'}},{provide:InicioApi,useValue:{perfil:()=>of({nombreCompleto:'Miguel',nombreUsuario:'miguel'})}}]});
  const f=TestBed.createComponent(HomePage);f.detectChanges();
  expect(f.componentInstance.actions().map(a=>a.route)).toEqual(['/app/inventario','/app/llegadas','/app/ventas/buscar','/app/ventas/ensamblaje','/app/seguimiento','/app/ubicaciones']);
  expect(f.nativeElement.querySelectorAll('.action-card').length).toBe(6);
  expect(f.nativeElement.querySelector('.grid.tres-columnas')).not.toBeNull();
  expect(f.nativeElement.textContent).not.toContain('Registrar ficha');f.destroy();
 });
});

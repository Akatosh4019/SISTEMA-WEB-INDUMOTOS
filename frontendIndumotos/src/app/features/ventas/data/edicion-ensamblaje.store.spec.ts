import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '../../../core/auth/auth.service';
import { EdicionEnsamblajeStore } from './edicion-ensamblaje.store';
describe('Borrador de cambio de moto',()=>{
 it('conserva campos al elegir y aísla por cuenta sin enviar cambios al backend',()=>{
  const acceso=signal({usuarioId:91});TestBed.configureTestingModule({providers:[{provide:AuthService,useValue:{access:acceso,can:()=>true}}]});
  const store=TestBed.inject(EdicionEnsamblajeStore),pedido:any={id:5,motocicletaId:1};
  store.guardar({pedido,mecanico:'MOISES',observacion:'Preparar para exhibición',motivo:'Unidad equivocada',moto:null});
  expect(store.elegir(5,{id:2,chasis:'REAL6583'} as any)).toBe(true);
  expect(store.leer(5)?.moto?.id).toBe(2);expect(store.leer(5)?.observacion).toBe('Preparar para exhibición');expect(store.leer(5)?.motivo).toBe('Unidad equivocada');expect(store.leer(6)).toBeNull();
  acceso.set({usuarioId:92});expect(store.leer(5)).toBeNull();acceso.set({usuarioId:91});store.limpiar();expect(store.leer(5)).toBeNull();
 });
});

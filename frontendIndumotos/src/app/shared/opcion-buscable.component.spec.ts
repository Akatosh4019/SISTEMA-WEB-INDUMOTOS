import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { OpcionBuscableComponent } from './opcion-buscable.component';
@Component({imports:[FormsModule,OpcionBuscableComponent],template:'<app-opcion-buscable label="Forma de pago" [options]="opciones" [(ngModel)]="valor" />'})
class Host {opciones=['EFECTIVO','TRANSFERENCIA','TRANSFERENCIA / YAPE'];valor='';}
describe('Opciones buscables',()=>{
 it('muestra todas al abrir, filtra al escribir y permite elegir con teclado',async()=>{
  TestBed.configureTestingModule({imports:[Host]});const f=TestBed.createComponent(Host);f.detectChanges();await f.whenStable();const input:HTMLInputElement=f.nativeElement.querySelector('input');
  input.dispatchEvent(new FocusEvent('focus'));f.detectChanges();expect(f.nativeElement.querySelectorAll('[role=option]')).toHaveLength(3);
  input.value='yap';input.dispatchEvent(new Event('input'));f.detectChanges();expect(f.nativeElement.querySelectorAll('[role=option]')).toHaveLength(1);
  input.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));f.detectChanges();await f.whenStable();
  expect(f.componentInstance.valor).toBe('TRANSFERENCIA / YAPE');expect(input.getAttribute('aria-expanded')).toBe('false');
 });
});

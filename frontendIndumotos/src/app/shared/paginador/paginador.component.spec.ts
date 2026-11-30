import { TestBed } from '@angular/core/testing';
import { PaginadorComponent, paginasVisibles } from './paginador.component';

function crear(total: number, pagina = 0) {
  TestBed.configureTestingModule({ imports: [PaginadorComponent] });
  const fixture = TestBed.createComponent(PaginadorComponent);
  fixture.componentRef.setInput('total', total);
  fixture.componentRef.setInput('pagina', pagina);
  fixture.componentRef.setInput('unidad', 'modelos');
  fixture.detectChanges();
  const emitidas: number[] = [];
  fixture.componentInstance.cambiar.subscribe(p => emitidas.push(p));
  return { fixture, comp: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, emitidas };
}

describe('Paginador', () => {
  it('muestra el rango y los botones de página de 10 en 10', () => {
    const { el } = crear(23, 1);
    expect(el.textContent).toContain('Mostrando 11–20 de 23 modelos');
    const numeros = [...el.querySelectorAll('.page-num')].map(b => b.textContent?.trim());
    expect(numeros).toEqual(['1', '2', '3']);
    expect(el.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('2');
  });

  it('con una sola página muestra el rango pero no los botones', () => {
    const { el } = crear(8);
    expect(el.textContent).toContain('Mostrando 1–8 de 8 modelos');
    expect(el.querySelector('.im-pager')).toBeNull();
  });

  it('sin filas no muestra nada', () => {
    const { el } = crear(0);
    expect(el.textContent?.trim()).toBe('');
  });

  it('avisa la página elegida y no sale de los límites', () => {
    const { comp, emitidas } = crear(23, 0);
    comp.ir(-1); comp.ir(0); comp.ir(3);
    comp.ir(2);
    expect(emitidas).toEqual([2]);
  });

  it('si la página quedó fuera de rango (tras filtrar) muestra la última', () => {
    const { el, comp } = crear(12, 7);
    expect(comp.actual()).toBe(1);
    expect(el.textContent).toContain('Mostrando 11–12 de 12');
  });

  it('muestra como máximo 5 números centrados en la actual', () => {
    expect(paginasVisibles(10, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(paginasVisibles(10, 5)).toEqual([3, 4, 5, 6, 7]);
    expect(paginasVisibles(10, 9)).toEqual([5, 6, 7, 8, 9]);
    expect(paginasVisibles(2, 1)).toEqual([0, 1]);
  });
});

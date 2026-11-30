import { Component, computed, input, output } from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';

/** Filas por página en todas las listas del sistema. */
export const POR_PAGINA = 10;

/** Hasta 5 números de página centrados en la actual (0 = primera página). */
export function paginasVisibles(total: number, actual: number, cuantas = 5): number[] {
  if (total <= 0) return [];
  const inicio = Math.max(0, Math.min(actual - Math.floor(cuantas / 2), total - cuantas));
  return Array.from({ length: Math.min(cuantas, total) }, (_, i) => inicio + i);
}

/**
 * Pie de tabla con el rango mostrado y la paginación, igual en todas las listas:
 * "Mostrando 11–20 de 23 trabajadores · ‹ Anterior 1 2 3 Siguiente ›".
 * Sirve para listas paginadas en el servidor o en el navegador: solo recibe la página actual y el total.
 */
@Component({
  selector: 'app-paginador',
  imports: [LucideChevronLeft, LucideChevronRight],
  template: `
    @if (total() > 0) {
      <div class="im-table-footer paginador">
        <span class="rango" aria-live="polite">Mostrando <strong>{{ desde() }}–{{ hasta() }}</strong> de <strong>{{ total() }}</strong> {{ unidad() }}</span>
        @if (paginas() > 1) {
          <nav class="im-pager" [attr.aria-label]="etiqueta()">
            <button type="button" class="im-btn im-btn--secondary im-btn--sm flecha" (click)="ir(actual() - 1)"
                    [disabled]="ocupado() || actual() === 0" aria-label="Página anterior">
              <svg lucideChevronLeft [size]="15"></svg><span class="texto">Anterior</span></button>
            @for (n of numeros(); track n) {
              <button type="button" class="im-btn im-btn--sm page-num" [class.im-btn--secondary]="n !== actual()" [class.active]="n === actual()"
                      [attr.aria-current]="n === actual() ? 'page' : null" [attr.aria-label]="'Página ' + (n + 1) + ' de ' + paginas()"
                      [disabled]="ocupado()" (click)="ir(n)">{{ n + 1 }}</button>
            }
            <button type="button" class="im-btn im-btn--secondary im-btn--sm flecha" (click)="ir(actual() + 1)"
                    [disabled]="ocupado() || actual() + 1 >= paginas()" aria-label="Página siguiente">
              <span class="texto">Siguiente</span><svg lucideChevronRight [size]="15"></svg></button>
          </nav>
        }
      </div>
    }`,
  styles: [`
    :host { display: block; }
    .paginador { padding-top: var(--im-space-3); }
    .rango strong { color: var(--im-ink); font-variant-numeric: tabular-nums; }
    .page-num { min-width: 34px; justify-content: center; font-variant-numeric: tabular-nums; }
    .flecha { gap: 4px; }
    @media (max-width: 520px) { .paginador { justify-content: center; } .flecha .texto { display: none; } }
  `]
})
export class PaginadorComponent {
  /** Página actual, empezando en 0. */
  readonly pagina = input(0);
  /** Total de filas (no de páginas). */
  readonly total = input(0);
  readonly porPagina = input(POR_PAGINA);
  /** Qué se cuenta: "modelos", "trabajadores"… */
  readonly unidad = input('registros');
  readonly etiqueta = input('Paginación');
  readonly ocupado = input(false);
  readonly cambiar = output<number>();

  readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.porPagina())));
  /** La página pedida, ajustada si quedó fuera de rango (por ejemplo, tras filtrar). */
  readonly actual = computed(() => Math.min(Math.max(0, this.pagina()), this.paginas() - 1));
  readonly desde = computed(() => this.actual() * this.porPagina() + 1);
  readonly hasta = computed(() => Math.min(this.total(), (this.actual() + 1) * this.porPagina()));
  readonly numeros = computed(() => paginasVisibles(this.paginas(), this.actual()));

  ir(p: number): void {
    if (this.ocupado() || p < 0 || p >= this.paginas() || p === this.actual()) return;
    this.cambiar.emit(p);
  }
}

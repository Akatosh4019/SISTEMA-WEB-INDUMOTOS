import { Component, computed, input, output, signal } from '@angular/core';
import { LucideChevronDown, LucideSearch, LucideSlidersHorizontal, LucideX } from '@lucide/angular';

/** Filtro activo que se muestra como "chip" removible. */
export interface FilterChip {
  key: string;
  label: string;
  value: string;
}

let secuencia = 0;

/**
 * Barra de filtros estándar para tablas.
 *
 *  ┌ buscador ─────────────┐ [filtros rápidos] [Filtros ③ ▾]
 *  └ panel desplegable con filtros avanzados (proyectado) ┘
 *  Filtros activos: (chip ×) (chip ×) Limpiar todo        24 resultados
 *
 * Contenido proyectado:
 *  - [filterQuick] ... controles siempre visibles (p. ej. control segmentado de estado)
 *  - [filterPanel] ... campos avanzados dentro del panel desplegable
 */
@Component({
  selector: 'app-filter-bar',
  imports: [LucideSearch, LucideSlidersHorizontal, LucideChevronDown, LucideX],
  templateUrl: './filter-bar.component.html',
  styleUrl: './filter-bar.component.css'
})
export class FilterBarComponent {
  readonly search = input<string>('');
  readonly searchPlaceholder = input<string>('Buscar…');
  readonly searchLabel = input<string>('Buscar');
  readonly chips = input<FilterChip[]>([]);
  readonly resultLabel = input<string>('');
  readonly busy = input<boolean>(false);
  /** Cuántos filtros del panel avanzado están activos (para el contador del botón). */
  readonly advancedCount = input<number>(0);
  /** Muestra el botón y panel de filtros avanzados. */
  readonly hasPanel = input<boolean>(true);
  /** Oculta el buscador (para listas que solo se filtran por estado). */
  readonly showSearch = input<boolean>(true);
  /** Texto de ayuda bajo el buscador (p. ej. formato esperado). */
  readonly hint = input<string>('');

  readonly searchChange = output<string>();
  readonly chipRemoved = output<string>();
  readonly cleared = output<void>();
  readonly openChange = output<boolean>();

  readonly open = signal(false);
  readonly panelId = `im-filter-panel-${++secuencia}`;
  readonly hayFiltros = computed(() => this.chips().length > 0);

  toggle(): void {
    this.open.update(v => !v);
    this.openChange.emit(this.open());
  }

  onInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }
}

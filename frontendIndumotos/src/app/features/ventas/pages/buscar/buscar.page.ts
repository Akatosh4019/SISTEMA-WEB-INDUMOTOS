import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import {
  LucideBike, LucideCheck, LucideChevronLeft, LucideChevronRight, LucideClipboardList, LucideInfo, LucideSearch, LucideSend
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';
import { estadoMoto } from '../../../../core/models/estados-moto.model';
import { FiltrosMotos, MotoVenta, OpcionVenta, PaginaVentas, TAMANO_PAGINA, nombrePreparacion } from '../../models/ventas.model';
import { VentasApi } from '../../data/ventas.api';
import { paginasVisibles } from '../../../../shared/utils/paginacion';
import { FilterBarComponent, FilterChip } from '../../../../shared/components/filter-bar/filter-bar.component';
import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

/** Ventas → Buscar motos: encontrar la unidad física y solicitarla a Facturación (no la reserva). */
@Component({
  selector: 'app-buscar-motos-page',
  imports: [OpcionBuscableComponent, FormsModule, RouterLink, FilterBarComponent, ModalComponent, LucideBike, LucideCheck, LucideChevronLeft,
    LucideChevronRight, LucideClipboardList, LucideInfo, LucideSearch, LucideSend],
  templateUrl: './buscar.page.html',
  styleUrl: '../../ventas.css'
})
export class BuscarMotosPage {
  private readonly api = inject(VentasApi);
  private readonly destroy = inject(DestroyRef);
  readonly auth = inject(AuthService);

  readonly iconoMoto = LucideBike;
  readonly nombrePreparacion = nombrePreparacion;
  readonly paginasVisibles = paginasVisibles;

  readonly opciones = signal<OpcionVenta[]>([]);
  readonly filtros = signal<FiltrosMotos>({ marca: '', modelo: '', color: '', chasis: '' });
  readonly resultado = signal<PaginaVentas<MotoVenta> | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');

  // Detalle y solicitud
  readonly seleccion = signal<MotoVenta | null>(null);
  readonly enviando = signal(false);
  readonly errorModal = signal('');
  requiereArmado = false;
  observacion = '';

  private readonly cambios = new Subject<void>();
  private consulta = 0;

  readonly marcas = computed(() => [...new Set(this.opciones().map(o => o.marca))].sort());
  readonly modelos = computed(() => [...new Set(this.opciones().filter(o => o.marca === this.filtros().marca).map(o => o.modelo))].sort());
  readonly colores = computed(() => [...new Set(this.opciones()
    .filter(o => o.marca === this.filtros().marca && (!this.filtros().modelo || o.modelo === this.filtros().modelo)).map(o => o.color))].sort());
  readonly chips = computed<FilterChip[]>(() => {
    const f = this.filtros(), chips: FilterChip[] = [];
    if (f.marca) chips.push({ key: 'marca', label: 'Marca', value: f.marca });
    if (f.modelo) chips.push({ key: 'modelo', label: 'Modelo', value: f.modelo });
    if (f.color) chips.push({ key: 'color', label: 'Color', value: f.color });
    return chips;
  });
  readonly sinFiltros = computed(() => { const f = this.filtros(); return !f.marca && !f.modelo && !f.color && !f.chasis.trim(); });
  readonly pista = computed(() => { const c = this.filtros().chasis.trim(); return c && c.length < 4 ? 'Escribe el chasis completo o sus últimos 4 caracteres.' : ''; });
  readonly totalPaginas = computed(() => Math.ceil((this.resultado()?.totalElementos ?? 0) / TAMANO_PAGINA));
  readonly resumen = computed(() => {
    const total = this.resultado()?.totalElementos;
    return total === undefined || this.sinFiltros() ? '' : `${total} ${total === 1 ? 'moto' : 'motos'}`;
  });

  constructor() {
    this.api.opciones().pipe(takeUntilDestroyed()).subscribe({ next: o => this.opciones.set(o), error: () => {} });
    this.cambios.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(() => this.buscar(0));
  }

  // ---------- Filtros ----------

  buscarChasis(valor: string): void { this.filtros.update(f => ({ ...f, chasis: valor })); this.cambios.next(); }
  elegirMarca(marca: string): void { this.filtros.update(f => ({ ...f, marca, modelo: '', color: '' })); this.buscar(0); }
  elegirModelo(modelo: string): void { this.filtros.update(f => ({ ...f, modelo, color: '' })); this.buscar(0); }
  elegirColor(color: string): void { this.filtros.update(f => ({ ...f, color })); this.buscar(0); }

  quitarFiltro(key: string): void {
    if (key === 'marca') this.elegirMarca('');
    else if (key === 'modelo') this.elegirModelo('');
    else if (key === 'color') this.elegirColor('');
  }

  limpiar(): void { this.filtros.set({ marca: '', modelo: '', color: '', chasis: '' }); this.buscar(0); }

  /** La API exige al menos un filtro; con el chasis, al menos 4 caracteres. */
  buscar(pagina: number): void {
    const consulta = ++this.consulta;
    this.error.set('');
    if (this.sinFiltros() || this.pista()) { this.resultado.set(null); this.cargando.set(false); return; }
    const f = this.filtros();
    this.cargando.set(true);
    this.api.buscar({ ...f, chasis: f.chasis.trim() }, pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: r => { if (consulta === this.consulta) { this.resultado.set(r); this.cargando.set(false); } },
      error: e => { if (consulta === this.consulta) { this.error.set(apiError(e)); this.cargando.set(false); } }
    });
  }

  // ---------- Presentación ----------

  estado(m: MotoVenta) { return estadoMoto(m.disponibilidad); }
  puedeSolicitar(m: MotoVenta): boolean { return this.auth.can('VENTA_SOLICITAR') && m.puedeSolicitar && !m.solicitudPropiaActiva; }

  // ---------- Detalle y solicitud ----------

  abrir(m: MotoVenta): void {
    this.seleccion.set(m); this.errorModal.set(''); this.requiereArmado = false; this.observacion = '';
  }

  cerrar(): void { if (!this.enviando()) this.seleccion.set(null); }

  solicitar(): void {
    const m = this.seleccion(); if (!m || this.enviando()) return;
    this.enviando.set(true); this.errorModal.set('');
    this.api.crear(m.id, this.requiereArmado, this.observacion.trim()).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: s => {
        this.enviando.set(false); this.seleccion.set(null);
        this.aviso.set(`Solicitud #${s.id} enviada a Facturación para ${m.marca} ${m.modelo}.`);
        this.buscar(this.resultado()?.pagina ?? 0);
      },
      error: e => { this.enviando.set(false); this.errorModal.set(apiError(e)); }
    });
  }
}

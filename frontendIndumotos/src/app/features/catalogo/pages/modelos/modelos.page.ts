import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideBike, LucideCircleCheck, LucideDynamicIcon, LucideImages, LucideLayers, LucidePalette, LucidePencil,
  LucidePlus, LucideStar, LucideTags, LucideTriangleAlert
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { MOTORIZACIONES, ModeloResumen, Motorizacion, TipoMoto, fichaCompleta, iconoTipo, nombreMotorizacion } from '../../models/catalogo.model';
import { FilterBarComponent, FilterChip } from '../../../../shared/components/filter-bar/filter-bar.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { POR_PAGINA, PaginadorComponent } from '../../../../shared/components/paginador/paginador.component';
import { ModeloEditorComponent } from '../../components/modelo-editor/modelo-editor.component';
import { TiposPanel } from '../../components/tipos-panel/tipos.panel';

interface Combinacion { marca: string; modelo: string; color: string; }
/** Combinación tal como la ve Administración: incluye las deshabilitadas. */
interface CombinacionEstado extends Combinacion { id: number; activo: boolean; }
type Rapido = 'todas' | Motorizacion | 'pendientes';

/** Administración → Modelos: marcas, modelos, colores, ficha técnica, fotos y tipos de moto. */
@Component({
  selector: 'app-modelos-page',
  imports: [FormsModule, RouterLink, FilterBarComponent, ModalComponent, ModeloEditorComponent, TiposPanel, PaginadorComponent, LucideDynamicIcon,
    LucideBike, LucideCircleCheck, LucideImages, LucideLayers, LucidePalette, LucidePencil, LucidePlus, LucideStar,
    LucideTags, LucideTriangleAlert],
  templateUrl: './modelos.page.html',
  styleUrl: './modelos.page.css'
})
export class ModelosPage implements OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);

  readonly motorizaciones = MOTORIZACIONES;
  readonly nombreMotorizacion = nombreMotorizacion;
  readonly iconoTipo = iconoTipo;
  readonly fichaCompleta = fichaCompleta;
  readonly iconoNuevo = LucidePlus;
  readonly iconoColores = LucidePalette;

  readonly vista = signal<'modelos' | 'tipos'>('modelos');
  readonly modelos = signal<ModeloResumen[]>([]);
  readonly combinaciones = signal<CombinacionEstado[]>([]);

  // Estado de cada color (combinación marca + modelo + color).
  readonly coloresDe = signal<ModeloResumen | null>(null);
  readonly cambiando = signal<number | null>(null);
  readonly errorColores = signal('');
  readonly combinacionesDelModelo = computed(() => {
    const m = this.coloresDe();
    return m ? this.combinacionesDe(m) : [];
  });
  readonly tipos = signal<TipoMoto[]>([]);
  readonly cargando = signal(true);
  readonly cargandoTipos = signal(true);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly portadas = signal<Record<number, string>>({});
  readonly editando = signal<number | null>(null);

  // Filtros (cliente: el catálogo tiene decenas de modelos, no miles).
  readonly busqueda = signal('');
  readonly rapido = signal<Rapido>('todas');
  readonly filtroTipo = signal<number | null>(null);
  readonly filtroMarca = signal('');
  readonly filtroEstado = signal<'' | 'activos' | 'inactivos'>('');

  // Alta de combinación marca + modelo + color.
  readonly creando = signal(false);
  readonly busyAlta = signal(false);
  readonly errorAlta = signal('');
  nueva: Combinacion & { hex: string } = { marca: '', modelo: '', color: '', hex: '' };

  readonly marcas = computed(() => [...new Set(this.modelos().map(m => m.marca))].sort((a, b) => a.localeCompare(b)));
  readonly modelosDeMarca = computed(() => {
    const marca = this.nueva.marca.trim().toLowerCase();
    return this.modelos().filter(m => m.marca.toLowerCase() === marca).map(m => m.modelo);
  });
  readonly tipoPorId = computed(() => new Map(this.tipos().map(t => [t.id, t])));

  readonly stats = computed(() => {
    const lista = this.modelos();
    return {
      total: lista.length,
      activos: lista.filter(m => m.activo).length,
      sinFicha: lista.filter(m => !fichaCompleta(m)).length,
      sinFotos: lista.filter(m => !m.tieneImagen && !(m.fotos ?? 0)).length,
      destacados: lista.filter(m => m.destacado).length
    };
  });

  readonly filtrados = computed(() => {
    const q = this.normalizar(this.busqueda());
    const r = this.rapido(); const tipo = this.filtroTipo(); const marca = this.filtroMarca(); const estado = this.filtroEstado();
    return this.modelos().filter(m =>
      (!q || this.normalizar(`${m.marca} ${m.modelo} ${m.colores.join(' ')}`).includes(q)) &&
      (r === 'todas' || (r === 'pendientes' ? !fichaCompleta(m) || (!m.tieneImagen && !(m.fotos ?? 0)) : m.motorizacion === r)) &&
      (!tipo || m.idTipo === tipo) && (!marca || m.marca === marca) &&
      (!estado || (estado === 'activos') === m.activo));
  });

  /** Página actual de la tabla (10 modelos por página, como el resto del sistema). */
  readonly pagina = signal(0);
  readonly porPagina = POR_PAGINA;
  readonly filasPagina = computed(() => {
    const lista = this.filtrados();
    const ultima = Math.max(0, Math.ceil(lista.length / POR_PAGINA) - 1);
    const inicio = Math.min(this.pagina(), ultima) * POR_PAGINA;
    return lista.slice(inicio, inicio + POR_PAGINA);
  });

  readonly chips = computed<FilterChip[]>(() => {
    const chips: FilterChip[] = [];
    if (this.filtroTipo()) chips.push({ key: 'tipo', label: 'Tipo', value: this.tipoPorId().get(this.filtroTipo()!)?.nombre ?? '—' });
    if (this.filtroMarca()) chips.push({ key: 'marca', label: 'Marca', value: this.filtroMarca() });
    if (this.filtroEstado()) chips.push({ key: 'estado', label: 'Estado', value: this.filtroEstado() === 'activos' ? 'Activos' : 'Inactivos' });
    return chips;
  });

  readonly resultado = computed(() => {
    const n = this.filtrados().length, total = this.modelos().length;
    return n === total ? `${total} ${total === 1 ? 'modelo' : 'modelos'}` : `${n} de ${total} modelos`;
  });

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => {
      this.vista.set(p.get('vista') === 'tipos' ? 'tipos' : 'modelos');
      const id = Number(p.get('id')); if (id) this.editando.set(id);
    });
    this.cargar(); this.cargarTipos();
    // Al buscar o filtrar se vuelve a la primera página.
    effect(() => {
      this.busqueda(); this.rapido(); this.filtroTipo(); this.filtroMarca(); this.filtroEstado();
      untracked(() => this.pagina.set(0));
    });
  }

  ngOnDestroy(): void { Object.values(this.portadas()).forEach(u => URL.revokeObjectURL(u)); }

  cargar(): void {
    this.cargando.set(true); this.error.set('');
    this.http.get<ModeloResumen[]>('/api/v1/catalogo-modelos').subscribe({
      next: lista => { this.modelos.set(lista); this.cargando.set(false); this.cargarPortadas(lista); },
      error: e => { this.cargando.set(false); this.error.set(apiError(e)); }
    });
    this.cargarCombinaciones();
  }

  /** Todas las combinaciones, incluidas las deshabilitadas (solo Administración). */
  cargarCombinaciones(): void {
    this.http.get<CombinacionEstado[]>('/api/v1/catalogo-motocicletas').subscribe({
      next: c => this.combinaciones.set(c),
      error: e => this.errorColores.set(apiError(e))
    });
  }

  cargarTipos(): void {
    this.cargandoTipos.set(true);
    this.http.get<TipoMoto[]>('/api/v1/catalogo-tipos', { params: { incluirInactivos: true } }).subscribe({
      next: t => { this.tipos.set(t); this.cargandoTipos.set(false); },
      error: e => { this.cargandoTipos.set(false); this.error.set(apiError(e)); }
    });
  }

  /** Recarga las portadas (cambian al editar); libera las anteriores. */
  private cargarPortadas(lista: ModeloResumen[]): void {
    Object.values(this.portadas()).forEach(u => URL.revokeObjectURL(u));
    this.portadas.set({});
    for (const m of lista.filter(x => x.tieneImagen))
      this.http.get(`/api/v1/catalogo-modelos/${m.id}/imagen`, { responseType: 'blob' }).subscribe({
        next: b => this.portadas.update(p => ({ ...p, [m.id]: URL.createObjectURL(b) })), error: () => {}
      });
  }

  private normalizar(v: string): string { return v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

  tipoDe(m: ModeloResumen): TipoMoto | undefined { return m.idTipo ? this.tipoPorId().get(m.idTipo) : undefined; }

  // ---------- Estado por color ----------

  combinacionesDe(m: ModeloResumen): CombinacionEstado[] {
    const n = (v: string) => v.trim().toLowerCase();
    return this.combinaciones()
      .filter(c => n(c.marca) === n(m.marca) && n(c.modelo) === n(m.modelo))
      .sort((a, b) => a.color.localeCompare(b.color, 'es') || a.id - b.id);
  }

  deshabilitadosDe(m: ModeloResumen): number { return this.combinacionesDe(m).filter(c => !c.activo).length; }

  abrirColores(m: ModeloResumen): void { this.errorColores.set(''); this.coloresDe.set(m); }
  cerrarColores(): void { if (this.cambiando() === null) this.coloresDe.set(null); }

  /** Habilita o deshabilita un color; deshabilitar lo retira de nuevas selecciones sin borrar registros. */
  cambiarEstadoColor(c: CombinacionEstado): void {
    if (this.cambiando() !== null) return;
    this.cambiando.set(c.id); this.errorColores.set('');
    this.http.put<CombinacionEstado>(`/api/v1/catalogo-motocicletas/${c.id}/estado`, { activo: !c.activo }).subscribe({
      next: r => {
        this.combinaciones.update(lista => lista.map(x => x.id === r.id ? r : x));
        this.cambiando.set(null);
        this.mostrarAviso(`${r.marca} ${r.modelo} · ${r.color} ${r.activo ? 'habilitado' : 'deshabilitado'}.`);
      },
      error: e => { this.cambiando.set(null); this.errorColores.set(apiError(e)); }
    });
  }

  quitarFiltro(key: string): void {
    if (key === 'tipo') this.filtroTipo.set(null);
    if (key === 'marca') this.filtroMarca.set('');
    if (key === 'estado') this.filtroEstado.set('');
  }

  limpiar(): void { this.busqueda.set(''); this.rapido.set('todas'); this.quitarFiltro('tipo'); this.quitarFiltro('marca'); this.quitarFiltro('estado'); }

  elegirRapido(r: Rapido): void { this.rapido.set(r); }

  mostrarAviso(texto: string): void {
    this.aviso.set(texto);
    setTimeout(() => { if (this.aviso() === texto) this.aviso.set(''); }, 4000);
  }

  alGuardar(texto: string): void { this.mostrarAviso(texto); this.cargar(); this.cargarTipos(); }
  alCambiarTipos(texto: string): void { this.mostrarAviso(texto); this.cargarTipos(); this.cargar(); }

  // ---------- Alta ----------

  abrirAlta(): void { this.nueva = { marca: '', modelo: '', color: '', hex: '' }; this.errorAlta.set(''); this.creando.set(true); }
  cerrarAlta(): void { if (!this.busyAlta()) this.creando.set(false); }

  existeCombinacion(): boolean {
    const n = (v: string) => v.trim().toLowerCase();
    return this.combinaciones().some(c => n(c.marca) === n(this.nueva.marca) && n(c.modelo) === n(this.nueva.modelo) && n(c.color) === n(this.nueva.color));
  }

  crear(): void {
    if (this.busyAlta()) return;
    const cuerpo = { marca: this.nueva.marca.trim(), modelo: this.nueva.modelo.trim(), color: this.nueva.color.trim() };
    if (!cuerpo.marca || !cuerpo.modelo || !cuerpo.color) { this.errorAlta.set('Completa marca, modelo y color.'); return; }
    if (this.existeCombinacion()) { this.errorAlta.set('Esa combinación ya está registrada.'); return; }
    const hex = this.nueva.hex;
    this.busyAlta.set(true); this.errorAlta.set('');
    this.http.post<Combinacion>('/api/v1/catalogo-motocicletas', cuerpo).subscribe({
      next: () => {
        this.http.get<ModeloResumen[]>('/api/v1/catalogo-modelos').subscribe({
          next: lista => {
            const n = (v: string) => v.toLowerCase();
            const modelo = lista.find(m => n(m.marca) === n(cuerpo.marca) && n(m.modelo) === n(cuerpo.modelo));
            const terminar = () => { this.busyAlta.set(false); this.creando.set(false);
              this.mostrarAviso(`${cuerpo.marca} ${cuerpo.modelo} · ${cuerpo.color} registrado.`); this.cargar(); };
            if (modelo && hex) this.http.put(`/api/v1/catalogo-modelos/${modelo.id}/colores`, { color: cuerpo.color, colorHex: hex })
              .subscribe({ next: terminar, error: terminar });
            else terminar();
          },
          error: () => { this.busyAlta.set(false); this.creando.set(false); this.cargar(); }
        });
      },
      error: e => { this.busyAlta.set(false); this.errorAlta.set(apiError(e)); }
    });
  }
}

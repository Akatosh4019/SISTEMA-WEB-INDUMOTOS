import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  LucideBike, LucideChevronLeft, LucideChevronRight, LucideClipboardList, LucideEye, LucideFileText,
  LucideFlag, LucideMapPin, LucidePackage, LucideScanSearch
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';
import { estadoMoto } from '../../../../core/models/estados-moto.model';
import { FilterBarComponent, FilterChip } from '../../../../shared/components/filter-bar/filter-bar.component';
import { DiferenciasPanel } from '../../components/diferencias-panel/diferencias.panel';
import { FichaDialogComponent } from '../../components/ficha-dialog/ficha-dialog.component';
import { FichasPage } from '../fichas/fichas.page';

/** Fila de la tabla. Los campos opcionales dependen del endpoint y de la versión del backend. */
export interface FilaMoto {
  id: number; marca: string; modelo: string; color: string; chasis: string;
  llegadaId?: number | null; numeroGuia?: string | null; ubicacion?: string | null;
  estado?: string | null; puedeOfrecerse?: boolean;
}
interface PaginaMotos { items: FilaMoto[]; pagina: number; tamano: number; totalElementos: number; totalPaginas: number }
interface ResumenApi { id: number; marca: string; modelo: string; color: string; chasisVista: string;
  llegadaId?: number | null; numeroGuia?: string | null; ubicacion?: string | null; estado?: string | null; puedeOfrecerse?: boolean }
interface PaginaApi { items: ResumenApi[]; pagina: number; tamano: number; totalElementos: number; totalPaginas: number }
interface UnidadApi { id: number; chasis: string; marca: string; modelo: string; color: string; ubicacion: string | null;
  estado: string; puedeOfrecerse: boolean }
interface Sede { id: number; codigo: string; nombre: string; tipo: string }
interface Opcion { marca: string; modelo: string; color: string }

type Vista = 'motos' | 'registro' | 'diferencias';
type Filtros = { chasis: string; marca: string; modelo: string; color: string };
const TAMANO = 10;

@Component({
  selector: 'app-inventario-page',
  imports: [OpcionBuscableComponent, FormsModule, RouterLink, FilterBarComponent, FichaDialogComponent, FichasPage, DiferenciasPanel,
    LucideBike, LucideChevronLeft, LucideChevronRight, LucideClipboardList, LucideEye, LucideFileText, LucideFlag,
    LucideMapPin, LucidePackage, LucideScanSearch],
  templateUrl: './inventario.page.html',
  styleUrl: './inventario.page.css'
})
export class InventarioPage implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly estadoMoto = estadoMoto;

  readonly vista = signal<Vista>('motos');
  readonly loading = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly page = signal<PaginaMotos | null>(null);
  readonly fichaAbierta = signal<number | null>(null);
  readonly guiaFiltro = signal<{ id: number; numeroGuia: string } | null>(null);
  readonly sedes = signal<Sede[]>([]);
  readonly catalogo = signal<Opcion[]>([]);
  readonly guiasPendientes = signal<number | null>(null);
  readonly casosPendientes = signal<number | null>(null);

  /** Con INVENTARIO_CONSULTAR se usa el listado completo; si no, la consulta de disponibilidad por chasis. */
  readonly modoInventario = computed(() => this.auth.can('INVENTARIO_CONSULTAR'));
  readonly puedeVerMotos = computed(() => this.auth.can('INVENTARIO_CONSULTAR') || this.auth.can('DISPONIBILIDAD_CONSULTAR'));
  readonly marcas = computed(() => [...new Set(this.catalogo().map(o => o.marca))]);

  filtros: Filtros = { chasis: '', marca: '', modelo: '', color: '' };
  ubicacionId = 0;
  private aplicados: Filtros & { ubicacionId: number } = { ...this.filtros, ubicacionId: 0 };
  private temporizador?: ReturnType<typeof setTimeout>;
  private consulta = 0;
  /** Consulta en curso del listado; se cancela al reemplazarla, limpiar o salir. */
  private consultaEnCurso?: Subscription;
  private inicializado = false;

 cambiarMarca(valor:string){if(valor===this.filtros.marca)return;this.filtros.marca=valor;this.filtros.modelo='';this.filtros.color='';this.alCambiarFiltro();}
 cambiarModelo(valor:string){if(valor===this.filtros.modelo)return;this.filtros.modelo=valor;this.filtros.color='';this.alCambiarFiltro();}
  ngOnInit(): void {
    if (this.auth.can('UBICACIONES_CONSULTAR')) this.http.get<Sede[]>('/api/v1/ubicaciones').subscribe({
      next: sedes => this.sedes.set(sedes), error: () => this.sedes.set([])
    });
    if (this.modoInventario())
      this.http.get<Opcion[]>('/api/v1/comercial/opciones').subscribe({
        next: o => this.catalogo.set(o), error: () => this.catalogo.set([])
      });
    this.cargarContadores();

    this.route.queryParamMap.subscribe(params => {
      const vista = params.get('vista');
      if (params.has('registro')) this.vista.set('registro');
      else if (vista === 'registro' || vista === 'diferencias') this.vista.set(vista);
      else this.vista.set(this.puedeVerMotos() ? 'motos' : this.auth.can('FICHAS_REGISTRAR') ? 'registro' : 'diferencias');

      const id = Number(params.get('id'));
      if (Number.isSafeInteger(id) && id > 0) this.fichaAbierta.set(id);

      const llegadaId = this.vista() === 'motos' ? Number(params.get('llegadaId')) : 0;
      const nuevaGuia = Number.isSafeInteger(llegadaId) && llegadaId > 0 ? llegadaId : null;
      const cambioGuia = (this.guiaFiltro()?.id ?? null) !== nuevaGuia;
      if (cambioGuia) {
        this.guiaFiltro.set(nuevaGuia ? { id: nuevaGuia, numeroGuia: '…' } : null);
        if (nuevaGuia) this.http.get<{ id: number; numeroGuia: string }>(`/api/v1/llegadas/${nuevaGuia}`).subscribe({
          next: g => this.guiaFiltro.set({ id: g.id, numeroGuia: g.numeroGuia }), error: () => {}
        });
      }
      if (this.vista() === 'motos' && this.modoInventario() && (!this.inicializado || cambioGuia)) this.cargar(0);
      this.inicializado = true;
    });
  }

  ngOnDestroy(): void { this.cancelarConsulta(); }

  /** Descarta la búsqueda automática pendiente y la consulta en curso, e ignora sus respuestas. */
  private cancelarConsulta(): void {
    clearTimeout(this.temporizador);
    this.consultaEnCurso?.unsubscribe();
    this.consultaEnCurso = undefined;
    ++this.consulta;
    this.loading.set(false);
  }

  private cargarContadores(): void {
    if (this.auth.can('FICHAS_REGISTRAR') && this.auth.can('INVENTARIO_CONSULTAR'))
      this.http.get<{ totalElementos: number }>('/api/v1/llegadas/pagina', { params: { estado: 'PENDIENTE', pagina: 0 } })
        .subscribe({ next: p => this.guiasPendientes.set(p.totalElementos), error: () => {} });
    if (this.auth.can('DIFERENCIAS_CONSULTAR'))
      this.http.get<{ totalElementos: number }>('/api/v1/diferencias', { params: { estado: 'PENDIENTE', pagina: 0 } })
        .subscribe({ next: p => this.casosPendientes.set(p.totalElementos), error: () => {} });
  }

  // ---------- Filtros ----------

  buscarChasis(valor: string): void {
    this.filtros.chasis = valor;
    this.alCambiarFiltro();
  }

  alCambiarFiltro(): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.buscar(true), 300);
  }

  /** Valida el chasis y consulta. En modo silencioso (al escribir) solo muestra una pista. */
  buscar(silencioso = false): void {
    clearTimeout(this.temporizador);
    const chasis = this.filtros.chasis.trim();
    const mensaje = this.validarChasis(chasis);
    this.aviso.set('');
    if (mensaje) {
      // Un chasis incompleto invalida la consulta anterior: sus resultados ya no corresponden.
      this.cancelarConsulta();
      this.page.set(null);
      if (silencioso) this.aviso.set(mensaje); else this.error.set(mensaje);
      return;
    }
    if (!this.modoInventario()) { this.buscarDisponibilidad(0); return; }
    this.aplicados = { chasis, marca: this.filtros.marca.trim(), modelo: this.filtros.modelo.trim(),
      color: this.filtros.color.trim(), ubicacionId: this.ubicacionId };
    this.cargar(0);
  }

  private validarChasis(chasis: string): string {
    if (!chasis) return '';
    if (!this.modoInventario()) return chasis.length < 4 ? 'Escribe al menos cuatro caracteres del chasis.' : '';
    if (chasis.length < 4 || (chasis.length === 4 && !/^\d{4}$/.test(chasis)))
      return 'Ingresa el chasis completo o sus últimos cuatro dígitos.';
    return '';
  }

  filtrosAvanzados(): number {
    return [this.aplicados.marca, this.aplicados.modelo, this.aplicados.color].filter(Boolean).length
      + (this.aplicados.ubicacionId ? 1 : 0);
  }

  chips(): FilterChip[] {
    const a = this.aplicados, chips: FilterChip[] = [];
    if (a.chasis) chips.push({ key: 'chasis', label: 'Chasis', value: a.chasis });
    if (this.guiaFiltro()) chips.push({ key: 'guia', label: 'Guía', value: this.guiaFiltro()!.numeroGuia });
    if (a.marca) chips.push({ key: 'marca', label: 'Marca', value: a.marca });
    if (a.modelo) chips.push({ key: 'modelo', label: 'Modelo', value: a.modelo });
    if (a.color) chips.push({ key: 'color', label: 'Color', value: a.color });
    if (a.ubicacionId) chips.push({ key: 'ubicacion', label: 'Ubicación',
      value: this.sedes().find(s => s.id === a.ubicacionId)?.nombre ?? `#${a.ubicacionId}` });
    return chips;
  }

  quitarFiltro(clave: string): void {
    if (clave === 'guia') { this.quitarGuia(); return; }
    if (clave === 'chasis') this.filtros.chasis = '';
    if (clave === 'marca') { this.filtros.marca = ''; this.filtros.modelo = ''; this.filtros.color = ''; }
    if (clave === 'modelo') { this.filtros.modelo = ''; this.filtros.color = ''; }
    if (clave === 'color') this.filtros.color = '';
    if (clave === 'ubicacion') this.ubicacionId = 0;
    this.buscar();
  }

  limpiar(): void {
    this.cancelarConsulta();
    this.filtros = { chasis: '', marca: '', modelo: '', color: '' };
    this.ubicacionId = 0; this.aviso.set('');
    this.aplicados = { ...this.filtros, ubicacionId: 0 };
    if (this.guiaFiltro()) { this.quitarGuia(); return; }
    if (this.modoInventario()) this.cargar(0); else this.page.set(null);
  }

  private quitarGuia(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { llegadaId: null }, queryParamsHandling: 'merge' });
  }

  modelos(): string[] { return [...new Set(this.catalogo().filter(o => !this.filtros.marca || o.marca === this.filtros.marca).map(o => o.modelo))]; }
  colores(): string[] {
    return [...new Set(this.catalogo().filter(o => (!this.filtros.marca || o.marca === this.filtros.marca) && (!this.filtros.modelo || o.modelo === this.filtros.modelo)).map(o => o.color))];
  }

  // ---------- Datos ----------

  irPagina(pagina: number): void {
    const actual = this.page();
    if (!actual || pagina < 0 || pagina >= actual.totalPaginas) return;
    if (this.modoInventario()) this.cargar(pagina); else this.buscarDisponibilidad(pagina);
  }

  paginasVisibles(total: number, actual: number): number[] {
    const inicio = Math.max(0, Math.min(actual - 2, total - 5));
    return Array.from({ length: Math.min(5, total - inicio) }, (_, i) => inicio + i);
  }

  resumen(p: PaginaMotos): string {
    if (!p.totalElementos) return 'Sin resultados';
    const desde = p.pagina * p.tamano + 1, hasta = Math.min(p.totalElementos, desde + p.items.length - 1);
    return `Mostrando ${desde}–${hasta} de ${p.totalElementos} ${p.totalElementos === 1 ? 'moto' : 'motos'}`;
  }

  recargar(): void {
    const p = this.page()?.pagina ?? 0;
    if (this.modoInventario()) this.cargar(p); else this.buscarDisponibilidad(p);
    this.cargarContadores();
  }

  private cargar(pagina: number): void {
    this.cancelarConsulta();
    const consulta = this.consulta;
    this.error.set(''); this.loading.set(true);
    let params = new HttpParams().set('pagina', pagina).set('tamano', TAMANO);
    for (const [campo, valor] of Object.entries(this.aplicados)) {
      if (campo !== 'ubicacionId' && valor) params = params.set(campo, String(valor));
    }
    if (this.aplicados.ubicacionId) params = params.set('ubicacionId', this.aplicados.ubicacionId);
    if (this.guiaFiltro()) params = params.set('llegadaId', this.guiaFiltro()!.id);
    this.consultaEnCurso = this.http.get<PaginaApi>('/api/v1/motocicletas', { params }).subscribe({
      next: r => {
        if (consulta !== this.consulta) return;
        this.page.set({ ...r, items: r.items.map(i => ({ id: i.id, marca: i.marca, modelo: i.modelo, color: i.color,
          chasis: i.chasisVista, llegadaId: i.llegadaId, numeroGuia: i.numeroGuia, ubicacion: i.ubicacion,
          estado: i.estado, puedeOfrecerse: i.puedeOfrecerse })) });
        this.loading.set(false);
      },
      error: e => { if (consulta !== this.consulta) return; this.page.set(null); this.error.set(apiError(e)); this.loading.set(false); }
    });
  }

  private buscarDisponibilidad(pagina: number): void {
    const chasis = this.filtros.chasis.trim();
    this.cancelarConsulta();
    if (chasis.length < 4) { this.page.set(null); return; }
    const consulta = this.consulta;
    this.error.set(''); this.loading.set(true);
    this.consultaEnCurso = this.http.get<{ items: UnidadApi[]; pagina: number; totalElementos: number }>('/api/v1/disponibilidad',
      { params: { chasis, pagina } }).subscribe({
      next: r => {
        if (consulta !== this.consulta) return;
        this.page.set({ items: r.items.map(u => ({ id: u.id, marca: u.marca, modelo: u.modelo, color: u.color, chasis: u.chasis,
          ubicacion: u.ubicacion, estado: u.estado, puedeOfrecerse: u.puedeOfrecerse })),
          pagina: r.pagina, tamano: TAMANO, totalElementos: r.totalElementos,
          totalPaginas: Math.ceil(r.totalElementos / TAMANO) });
        this.loading.set(false);
      },
      error: e => { if (consulta !== this.consulta) return; this.error.set(apiError(e)); this.loading.set(false); }
    });
  }

  // ---------- Ficha ----------

  abrirFicha(id: number): void { this.fichaAbierta.set(id); }

  cerrarFicha(): void {
    this.fichaAbierta.set(null);
    if (this.route.snapshot.queryParamMap.has('id'))
      void this.router.navigate([], { relativeTo: this.route, queryParams: { id: null }, queryParamsHandling: 'merge' });
  }
}

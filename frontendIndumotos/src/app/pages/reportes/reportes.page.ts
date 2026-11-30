import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideArrowDownWideNarrow, LucideAward, LucideBanknote, LucideChartColumn, LucideCoins, LucideFileDown, LucideFileSpreadsheet,
  LucideGauge, LucideLoaderCircle, LucidePackage, LucideStore, LucideTable2, LucideTrendingUp
} from '@lucide/angular';
import { apiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { Contexto, descargarExcel, descargarPdf, excelRotacion, excelVentas, nombreArchivo, pdfRotacion, pdfVentas, tipoSede } from './exportar-informe';
import { RotacionStockComponent } from './rotacion-stock.component';

export type Periodo = 'SEMANA' | 'MES' | 'ANIO';
/** Pestañas de Reportes; la elegida queda en la dirección (?vista=rotacion). */
export type VistaReporte = 'ventas' | 'rotacion';
export interface ModeloVendido { marca: string; modelo: string; cantidad: number; importe: number; }
export interface TiendaVentas { tienda: string; cantidad: number; importe: number; }
export interface Punto { fecha: string; cantidad: number; }
/** otrasSedes: taller, despacho u otra sede (o sin ubicación confirmada), para que las columnas sumen el total. */
export interface StockModelo { marca: string; modelo: string; total: number; enAlmacen: number; enTienda: number; enCamino: number; otrasSedes: number; }
/** Motos sin vender en cada sede y las que van en camino hacia ella. tipo: ALMACEN, TIENDA, TALLER, DESPACHO o '-'. */
export interface StockSede { sede: string; tipo: string; enSede: number; llegando: number; }
export interface Reporte {
  periodo: Periodo; desde: string; hasta: string; unidadesVendidas: number; importeTotal: number;
  masVendidos: ModeloVendido[]; menosVendidos: ModeloVendido[]; porTienda: TiendaVentas[]; serie: Punto[]; stock: StockModelo[]; porSede?: StockSede[];
}

/** Una barra del gráfico, ya posicionada en el lienzo SVG. */
interface Barra { x: number; y: number; ancho: number; alto: number; centro: number; punto: Punto; etiqueta: string; d: string; }

const PERIODOS: { codigo: Periodo; nombre: string }[] = [
  { codigo: 'SEMANA', nombre: '7 días' }, { codigo: 'MES', nombre: '30 días' }, { codigo: 'ANIO', nombre: '12 meses' }
];
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const SOLES = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 0 });
const NUMERO = new Intl.NumberFormat('es-PE');

/** Márgenes del gráfico en px; el ancho se mide del contenedor para que el texto no se deforme. */
export const LIENZO = { ancho: 720, alto: 240, izq: 36, der: 8, arriba: 14, abajo: 26 };

/** Tope "redondo" y par del eje, para que el tope y su mitad sean enteros fáciles de leer. */
export function topeEje(maximo: number): number {
  if (maximo <= 4) return 4;
  const base = 10 ** Math.floor(Math.log10(maximo));
  return [1, 2, 4, 6, 8, 10].map(f => f * base).find(v => v >= maximo) ?? maximo;
}

/** Análisis → Reportes: pestaña Ventas (periodo, tienda y modelo) y pestaña Rotación y stock. */
@Component({
  selector: 'app-reportes-page',
  imports: [RouterLink, LucideArrowDownWideNarrow, LucideAward, LucideBanknote, LucideChartColumn, LucideCoins, LucideFileDown,
    LucideFileSpreadsheet, LucideGauge, LucideLoaderCircle, LucidePackage, LucideStore, LucideTable2, LucideTrendingUp, RotacionStockComponent],
  templateUrl: './reportes.page.html',
  styleUrl: './reportes.page.css'
})
export class ReportesPage {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  readonly usuario = computed(() => this.auth.access()?.nombreUsuario ?? null);
  /** Archivo que se está generando ('pdf' o 'xlsx'), para mostrar el progreso y evitar dobles clics. */
  readonly exportando = signal<'pdf' | 'xlsx' | null>(null);
  readonly errorExportar = signal('');

  readonly vista = signal<VistaReporte>('ventas');
  private readonly rotacion = viewChild(RotacionStockComponent);
  readonly tituloInforme = computed(() => this.vista() === 'rotacion' ? 'Rotación y stock mínimo' : 'Reporte de ventas');
  readonly puedeExportar = computed(() => this.vista() === 'rotacion'
    ? !!this.rotacion()?.reporte() && !this.rotacion()?.cargando()
    : !!this.reporte() && !this.cargando());

  readonly periodos = PERIODOS;
  readonly ancho = signal(LIENZO.ancho);
  readonly lienzo = computed(() => ({ ...LIENZO, ancho: this.ancho() }));
  private readonly grafico = viewChild<ElementRef<HTMLElement>>('grafico');
  readonly periodo = signal<Periodo>('MES');
  readonly reporte = signal<Reporte | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly vistaModelos = signal<'mas' | 'menos'>('mas');
  readonly activa = signal<number | null>(null);
  readonly verTabla = signal(false);
  private consulta = 0;

  readonly precioPromedio = computed(() => { const r = this.reporte(); return r && r.unidadesVendidas ? r.importeTotal / r.unidadesVendidas : 0; });
  readonly stockTotal = computed(() => (this.reporte()?.stock ?? []).reduce((s, x) => s + x.total, 0));
  readonly totalSedes = computed(() => (this.reporte()?.porSede ?? []).reduce((t, s) => ({ enSede: t.enSede + s.enSede, llegando: t.llegando + s.llegando }), { enSede: 0, llegando: 0 }));
  readonly tipoSede = tipoSede;
  readonly tope = computed(() => topeEje(Math.max(0, ...(this.reporte()?.serie ?? []).map(p => p.cantidad))));
  readonly marcasEje = computed(() => { const t = this.tope(); return [0, t / 2, t]; });

  readonly barras = computed<Barra[]>(() => {
    const serie = this.reporte()?.serie ?? []; if (!serie.length) return [];
    const L = this.lienzo(), anchoUtil = L.ancho - L.izq - L.der, altoUtil = L.alto - L.arriba - L.abajo;
    const banda = anchoUtil / serie.length, ancho = Math.max(3, Math.min(28, banda * 0.62)), r = Math.min(4, ancho / 2);
    const paso = serie.length > 14 ? 5 : 1;
    return serie.map((p, i) => {
      const alto = p.cantidad ? Math.max(2, (p.cantidad / this.tope()) * altoUtil) : 0;
      const centro = L.izq + banda * i + banda / 2, x = centro - ancho / 2, y = L.arriba + altoUtil - alto;
      const base = L.arriba + altoUtil, radio = Math.min(r, alto);
      // Rectángulo con solo las esquinas superiores redondeadas (el extremo de datos), anclado a la línea base.
      const d = alto ? `M${x},${base}V${y + radio}Q${x},${y} ${x + radio},${y}H${x + ancho - radio}Q${x + ancho},${y} ${x + ancho},${y + radio}V${base}Z` : '';
      const ultimo = i === serie.length - 1;
      return { x, y, ancho, alto, centro, punto: p, d, etiqueta: i % paso === 0 || (ultimo && paso === 1) ? this.etiquetaCorta(p.fecha) : '' };
    });
  });

  readonly maxTienda = computed(() => Math.max(1, ...(this.reporte()?.porTienda ?? []).map(t => t.cantidad)));
  readonly modelos = computed(() => this.vistaModelos() === 'mas' ? this.reporte()?.masVendidos ?? [] : this.reporte()?.menosVendidos ?? []);

  /** Mide el contenedor del gráfico: 1 unidad del SVG = 1 px, así el texto del eje no se deforma. */
  private readonly observador = typeof ResizeObserver === 'undefined' ? null
    : new ResizeObserver(([e]) => this.ancho.set(Math.max(280, Math.round(e.contentRect.width))));

  constructor() {
    // Las ventas se piden solo al abrir su pestaña (y una vez); la rotación las pide su propio componente.
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.vista.set(params.get('vista') === 'rotacion' ? 'rotacion' : 'ventas');
      if (this.vista() === 'ventas' && !this.reporte() && !this.cargando()) this.cargar();
    });
    effect(onCleanup => {
      const el = this.grafico()?.nativeElement;
      if (!el || !this.observador) return;
      this.observador.observe(el);
      onCleanup(() => this.observador?.unobserve(el));
    });
    inject(DestroyRef).onDestroy(() => this.observador?.disconnect());
  }

  cambiar(p: Periodo): void { if (p !== this.periodo()) { this.periodo.set(p); this.activa.set(null); this.cargar(); } }

  cargar(): void {
    const consulta = ++this.consulta;
    this.cargando.set(true); this.error.set('');
    this.http.get<Reporte>('/api/v1/reportes/ventas', { params: { periodo: this.periodo() } }).subscribe({
      next: r => { if (consulta === this.consulta) { this.reporte.set(r); this.cargando.set(false); } },
      error: e => { if (consulta === this.consulta) { this.error.set(apiError(e)); this.cargando.set(false); } }
    });
  }

  /** "Ventas de los últimos 30 días · del 30/10/2026 al 28/11/2026" para el encabezado del PDF. */
  detalleInforme(): string {
    if (this.vista() === 'rotacion') return this.rotacion()?.detalleInforme() ?? '';
    const r = this.reporte(); if (!r) return '';
    const nombre = PERIODOS.find(p => p.codigo === r.periodo)?.nombre ?? '';
    return `Ventas de los últimos ${nombre} · del ${this.fecha(r.desde)} al ${this.fecha(r.hasta)}`;
  }

  /**
   * Descarga la pestaña que se está viendo como PDF o Excel. El archivo se arma en el navegador con el diseño de
   * Indumotos: no abre la ventana de impresión ni cambia el tema de la pantalla. La rotación exporta todos los
   * modelos del filtro elegido, no solo la página de 10 que se ve.
   */
  async exportar(tipo: 'pdf' | 'xlsx'): Promise<void> {
    if (!this.puedeExportar() || this.exportando()) return;
    this.exportando.set(tipo); this.errorExportar.set('');
    // El PDF se genera con el mismo tema que la pantalla (claro u oscuro), sin cambiarla.
    const tema = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const ctx: Contexto = { titulo: this.tituloInforme(), detalle: this.detalleInforme(), usuario: this.usuario(), generado: new Date(), tema };
    try {
      const rotacion = this.vista() === 'rotacion' ? this.rotacion() : undefined;
      if (rotacion) {
        const r = rotacion.reporte()!;
        const base = `Rotacion y stock Indumotos ${r.tienda ? r.tienda.nombre + ' ' : ''}${r.hasta}`;
        if (tipo === 'pdf') await descargarPdf(await pdfRotacion(r, rotacion.visibles(), ctx), nombreArchivo(base, 'pdf'));
        else await descargarExcel(await excelRotacion(r, rotacion.visibles(), ctx), nombreArchivo(base, 'xlsx'));
      } else {
        const r = this.reporte()!;
        const base = `Reporte de ventas Indumotos ${r.hasta}`;
        if (tipo === 'pdf') await descargarPdf(await pdfVentas(r, ctx), nombreArchivo(base, 'pdf'));
        else await descargarExcel(await excelVentas(r, ctx), nombreArchivo(base, 'xlsx'));
      }
    } catch {
      this.errorExportar.set('No se pudo generar el archivo. Inténtalo de nuevo; si continúa, avisa a soporte técnico.');
    } finally {
      this.exportando.set(null);
    }
  }

  soles(v: number): string { return SOLES.format(v ?? 0); }
  numero(v: number): string { return NUMERO.format(v ?? 0); }

  /** "28/11/2026" para rangos. */
  fecha(iso: string): string { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }
  /** Etiqueta del tooltip: "28 Nov" o "Nov 2026". */
  etiquetaLarga(iso: string): string {
    const [a, m, d] = iso.split('-');
    return this.periodo() === 'ANIO' ? `${MESES[+m - 1]} ${a}` : `${+d} ${MESES[+m - 1]}`;
  }
  etiquetaCorta(iso: string): string {
    const [, m, d] = iso.split('-');
    return this.periodo() === 'ANIO' ? MESES[+m - 1] : `${d}/${m}`;
  }

  yDe(valor: number): number {
    const L = this.lienzo(); return L.arriba + (L.alto - L.arriba - L.abajo) * (1 - valor / this.tope());
  }

  /** Posición del tooltip en % del ancho, para que siga a la barra al cambiar el tamaño. */
  izquierdaTooltip(b: Barra): number { return (b.centro / this.ancho()) * 100; }
  /** Ancho de la franja de cada barra (área de interacción). */
  banda(): number { const L = this.lienzo(); return (L.ancho - L.izq - L.der) / Math.max(1, this.barras().length); }

  porcentajeTienda(t: TiendaVentas): number { return (t.cantidad / this.maxTienda()) * 100; }
}

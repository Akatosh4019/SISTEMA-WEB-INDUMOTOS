import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideDownload, LucideGauge, LucideInfo, LucideStore, LucideTriangleAlert } from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { Celda, descargarCsv } from '../../../../shared/utils/csv';
import { POR_PAGINA as FILAS, PaginadorComponent, paginasVisibles } from '../../../../shared/components/paginador/paginador.component';

export type Rotacion = 'ALTA' | 'MEDIA' | 'BAJA' | 'SIN_VENTAS';
export interface ModeloRotacion {
  marca: string; modelo: string; rotacion: Rotacion; vendidas: number; ventaMensual: number;
  enAlmacen: number; enTienda: number; enCamino: number; stock: number; minimoSugerido: number; faltante: number;
  sinStockEnTienda: boolean;
  /** Tiendas donde falta un modelo de alta rotación (sin unidades ni envíos en camino). */
  tiendasSinStock: string[];
}
export interface TiendaReporte { id: number; nombre: string; }
export interface ReporteRotacion {
  dias: number; desde: string; hasta: string; criterio: string;
  /** null = toda la empresa. */
  tienda: TiendaReporte | null; tiendas: TiendaReporte[];
  resumen: { alta: number; media: number; baja: number; sinVentas: number; alertasTienda: number; conFaltante: number };
  modelos: ModeloRotacion[];
}

export const NIVELES: { codigo: Rotacion; nombre: string; tono: string }[] = [
  { codigo: 'ALTA', nombre: 'Alta', tono: 'success' }, { codigo: 'MEDIA', nombre: 'Media', tono: 'info' },
  { codigo: 'BAJA', nombre: 'Baja', tono: 'warning' }, { codigo: 'SIN_VENTAS', nombre: 'Sin ventas', tono: 'neutral' }
];
const VENTANAS = [30, 60, 90, 180];
/** Filas por página, igual que el resto de listas del sistema. */
export const POR_PAGINA = FILAS;
const DECIMAL = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

/** Reportes → Rotación y stock mínimo: qué modelos se venden más, cuánto stock tienen y cuántos faltan. */
@Component({
  selector: 'app-rotacion-stock',
  imports: [FormsModule, PaginadorComponent, LucideDownload, LucideGauge, LucideInfo, LucideStore, LucideTriangleAlert],
  templateUrl: './rotacion-stock.component.html',
  styleUrl: './rotacion-stock.component.css'
})
export class RotacionStockComponent {
  private readonly http = inject(HttpClient);
  readonly ventanas = VENTANAS;
  readonly niveles = NIVELES;
  readonly dias = signal(90);
  /** null = toda la empresa. */
  readonly tiendaId = signal<number | null>(null);
  readonly tiendas = signal<TiendaReporte[]>([]);
  readonly filtro = signal<Rotacion | 'TODAS' | 'ALERTAS'>('TODAS');
  readonly reporte = signal<ReporteRotacion | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly pagina = signal(0);
  /** Al imprimir el PDF se muestran todas las filas, no solo la página actual. */
  readonly mostrarTodo = signal(false);
  private consulta = 0;

  readonly visibles = computed(() => {
    const modelos = this.reporte()?.modelos ?? [], f = this.filtro();
    if (f === 'TODAS') return modelos;
    if (f === 'ALERTAS') return modelos.filter(m => m.sinStockEnTienda || m.faltante > 0);
    return modelos.filter(m => m.rotacion === f);
  });
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.visibles().length / POR_PAGINA)));
  /** Filas de la página actual (o todas, al imprimir). */
  readonly filas = computed(() => {
    const todas = this.visibles();
    if (this.mostrarTodo()) return todas;
    const inicio = Math.min(this.pagina(), this.totalPaginas() - 1) * POR_PAGINA;
    return todas.slice(inicio, inicio + POR_PAGINA);
  });
  /** "1–10 de 12" */
  readonly rango = computed(() => {
    const total = this.visibles().length; if (!total) return '';
    const inicio = Math.min(this.pagina(), this.totalPaginas() - 1) * POR_PAGINA;
    return `${inicio + 1}–${Math.min(inicio + POR_PAGINA, total)} de ${total}`;
  });
  /** Hasta 5 números de página alrededor de la actual (mismo criterio que Trabajadores). */
  readonly paginasVisibles = computed(() => paginasVisibles(this.totalPaginas(), this.pagina()));

  constructor() { this.cargar(); }

  cambiarDias(d: number): void { if (d !== this.dias()) { this.dias.set(d); this.pagina.set(0); this.cargar(); } }
  cambiarTienda(id: number | null): void { if (id !== this.tiendaId()) { this.tiendaId.set(id); this.pagina.set(0); this.cargar(); } }
  elegirFiltro(f: Rotacion | 'TODAS' | 'ALERTAS'): void { this.filtro.set(f); this.pagina.set(0); }
  irPagina(p: number): void { if (p >= 0 && p < this.totalPaginas()) this.pagina.set(p); }

  /** Texto del encabezado del PDF. */
  detalleInforme(): string {
    const r = this.reporte(); if (!r) return '';
    const filtro = this.filtro();
    const parte = filtro === 'TODAS' ? 'todos los modelos' : filtro === 'ALERTAS' ? 'modelos por reponer'
      : `rotación ${this.nivel(filtro).nombre.toLowerCase()}`;
    const donde = r.tienda ? r.tienda.nombre : 'Toda la empresa';
    return `${donde} · ventas de los últimos ${r.dias} días · del ${this.fecha(r.desde)} al ${this.fecha(r.hasta)} · ${parte}`;
  }

  cargar(): void {
    const consulta = ++this.consulta;
    this.cargando.set(true); this.error.set('');
    const tienda = this.tiendaId();
    const params: Record<string, number> = tienda === null ? { dias: this.dias() } : { dias: this.dias(), tiendaId: tienda };
    this.http.get<ReporteRotacion>('/api/v1/reportes/rotacion', { params }).subscribe({
      next: r => { if (consulta === this.consulta) { this.reporte.set(r); this.tiendas.set(r.tiendas ?? []); this.cargando.set(false); } },
      error: e => { if (consulta === this.consulta) { this.error.set(apiError(e)); this.cargando.set(false); } }
    });
  }

  nivel(r: Rotacion) { return NIVELES.find(n => n.codigo === r) ?? NIVELES[3]; }
  cantidad(r: Rotacion): number {
    const s = this.reporte()?.resumen; if (!s) return 0;
    return { ALTA: s.alta, MEDIA: s.media, BAJA: s.baja, SIN_VENTAS: s.sinVentas }[r];
  }
  decimal(v: number): string { return DECIMAL.format(v ?? 0); }
  fecha(iso: string): string { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }

  exportar(): void {
    const r = this.reporte(); if (!r) return;
    const filas: Celda[][] = [
      [`Rotación y stock mínimo · ${r.tienda ? r.tienda.nombre : 'Toda la empresa'} · ventas del ${this.fecha(r.desde)} al ${this.fecha(r.hasta)} (${r.dias} días)`],
      [r.criterio], [],
      ['Marca', 'Modelo', 'Rotación', `Vendidas (${r.dias} días)`, 'Venta por mes', 'En tienda', 'En almacén', 'En camino',
        'Stock total', 'Mínimo sugerido', 'Faltan', 'Alerta', 'Falta en tiendas']
    ];
    for (const m of this.visibles()) filas.push([m.marca, m.modelo, this.nivel(m.rotacion).nombre, m.vendidas, m.ventaMensual,
      m.enTienda, m.enAlmacen, m.enCamino, m.stock, m.minimoSugerido, m.faltante,
      m.sinStockEnTienda ? 'Alta rotación sin stock en tienda' : m.faltante > 0 ? 'Stock por debajo del mínimo' : '',
      (m.tiendasSinStock ?? []).join(', ')]);
    descargarCsv(`rotacion-stock-${r.hasta}.csv`, filas);
  }
}

import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { LucideDownload, LucideGauge, LucideInfo, LucideTriangleAlert } from '@lucide/angular';
import { apiError } from '../../core/api-error';
import { Celda, descargarCsv } from '../../core/csv';

export type Rotacion = 'ALTA' | 'MEDIA' | 'BAJA' | 'SIN_VENTAS';
export interface ModeloRotacion {
  marca: string; modelo: string; rotacion: Rotacion; vendidas: number; ventaMensual: number;
  enAlmacen: number; enTienda: number; enCamino: number; stock: number; minimoSugerido: number; faltante: number;
  sinStockEnTienda: boolean;
}
export interface ReporteRotacion {
  dias: number; desde: string; hasta: string; criterio: string;
  resumen: { alta: number; media: number; baja: number; sinVentas: number; alertasTienda: number; conFaltante: number };
  modelos: ModeloRotacion[];
}

export const NIVELES: { codigo: Rotacion; nombre: string; tono: string }[] = [
  { codigo: 'ALTA', nombre: 'Alta', tono: 'success' }, { codigo: 'MEDIA', nombre: 'Media', tono: 'info' },
  { codigo: 'BAJA', nombre: 'Baja', tono: 'warning' }, { codigo: 'SIN_VENTAS', nombre: 'Sin ventas', tono: 'neutral' }
];
const VENTANAS = [30, 60, 90, 180];
const DECIMAL = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

/** Reportes → Rotación y stock mínimo: qué modelos se venden más, cuánto stock tienen y cuántos faltan. */
@Component({
  selector: 'app-rotacion-stock',
  imports: [LucideDownload, LucideGauge, LucideInfo, LucideTriangleAlert],
  templateUrl: './rotacion-stock.component.html',
  styleUrl: './rotacion-stock.component.css'
})
export class RotacionStockComponent {
  private readonly http = inject(HttpClient);
  readonly ventanas = VENTANAS;
  readonly niveles = NIVELES;
  readonly dias = signal(90);
  readonly filtro = signal<Rotacion | 'TODAS' | 'ALERTAS'>('TODAS');
  readonly reporte = signal<ReporteRotacion | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  private consulta = 0;

  readonly visibles = computed(() => {
    const modelos = this.reporte()?.modelos ?? [], f = this.filtro();
    if (f === 'TODAS') return modelos;
    if (f === 'ALERTAS') return modelos.filter(m => m.sinStockEnTienda || m.faltante > 0);
    return modelos.filter(m => m.rotacion === f);
  });

  constructor() { this.cargar(); }

  cambiarDias(d: number): void { if (d !== this.dias()) { this.dias.set(d); this.cargar(); } }

  cargar(): void {
    const consulta = ++this.consulta;
    this.cargando.set(true); this.error.set('');
    this.http.get<ReporteRotacion>('/api/v1/reportes/rotacion', { params: { dias: this.dias() } }).subscribe({
      next: r => { if (consulta === this.consulta) { this.reporte.set(r); this.cargando.set(false); } },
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
      [`Rotación y stock mínimo · ventas del ${this.fecha(r.desde)} al ${this.fecha(r.hasta)} (${r.dias} días)`],
      [r.criterio], [],
      ['Marca', 'Modelo', 'Rotación', `Vendidas (${r.dias} días)`, 'Venta por mes', 'En tienda', 'En almacén', 'En camino',
        'Stock total', 'Mínimo sugerido', 'Faltan', 'Alerta']
    ];
    for (const m of this.visibles()) filas.push([m.marca, m.modelo, this.nivel(m.rotacion).nombre, m.vendidas, m.ventaMensual,
      m.enTienda, m.enAlmacen, m.enCamino, m.stock, m.minimoSugerido, m.faltante,
      m.sinStockEnTienda ? 'Alta rotación sin stock en tienda' : m.faltante > 0 ? 'Stock por debajo del mínimo' : '']);
    descargarCsv(`rotacion-stock-${r.hasta}.csv`, filas);
  }
}

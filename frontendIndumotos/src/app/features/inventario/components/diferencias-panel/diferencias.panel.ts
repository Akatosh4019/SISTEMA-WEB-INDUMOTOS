import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideArrowRight, LucideCheck, LucideChevronLeft, LucideChevronRight, LucideFileSearch,
  LucideFlag, LucideScanSearch, LucideUserRound
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';
import { nombreCampo } from '../../../../core/models/estados-moto.model';
import { FilterBarComponent } from '../../../../shared/components/filter-bar/filter-bar.component';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

export interface CasoDiferencia {
  id: number; motocicletaId: number; chasis: string; campo: string; valorObservado: string; descripcion: string;
  estado: 'PENDIENTE' | 'RESUELTA' | string; reportante: string; reportadaEn: string; valorAnterior: string | null;
  valorCorregido: string | null; fuente: string | null; resolucion: string | null; resolutor: string | null; resueltaEn: string | null;
}
interface Pagina { items: CasoDiferencia[]; pagina: number; totalElementos: number }

const TAMANO = 10;

/** Casos de diferencia de datos: Facturación los reporta, Inventarios los investiga y resuelve. */
@Component({
  selector: 'app-diferencias-panel',
  imports: [DatePipe, FormsModule, FilterBarComponent, ModalComponent, LucideArrowRight, LucideCheck,
    LucideChevronLeft, LucideChevronRight, LucideFlag, LucideScanSearch, LucideUserRound],
  templateUrl: './diferencias.panel.html',
  styleUrl: './diferencias.panel.css'
})
export class DiferenciasPanel implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);

  /** Pide al contenedor abrir la ficha de la moto del caso. */
  readonly abrirFicha = output<number>();
  /** Informa cuántos casos pendientes hay (para el contador de la pestaña). */
  readonly pendientes = output<number>();

  readonly nombreCampo = nombreCampo;
  readonly iconoCaso = LucideFileSearch;
  readonly estados = [
    { value: 'PENDIENTE', label: 'Pendientes' },
    { value: 'RESUELTA', label: 'Resueltas' },
    { value: 'TODAS', label: 'Todas' }
  ] as const;

  readonly casos = signal<Pagina | null>(null);
  readonly pagina = signal(0);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly caso = signal<CasoDiferencia | null>(null);
  readonly busy = signal(false);
  readonly errorCaso = signal('');

  filtro: string = 'PENDIENTE';
  valorCorregido = '';
  fuente = '';
  resolucion = '';

  ngOnInit(): void { this.cargar(0); }

  elegirEstado(valor: string): void {
    if (this.filtro === valor) return;
    this.filtro = valor;
    this.cargar(0);
  }

  cargar(pagina: number): void {
    if (pagina < 0) return;
    this.cargando.set(true); this.error.set('');
    this.http.get<Pagina>('/api/v1/diferencias', { params: { estado: this.filtro, pagina } }).subscribe({
      next: v => {
        this.casos.set(v); this.pagina.set(pagina); this.cargando.set(false);
        if (this.filtro === 'PENDIENTE') this.pendientes.emit(v.totalElementos);
      },
      error: e => { this.error.set(apiError(e)); this.cargando.set(false); }
    });
  }

  totalPaginas(): number { return Math.max(1, Math.ceil((this.casos()?.totalElementos ?? 0) / TAMANO)); }
  resumen(): string {
    const total = this.casos()?.totalElementos ?? 0;
    return total ? `${total} ${total === 1 ? 'caso' : 'casos'}` : 'Sin casos';
  }

  abrirCaso(c: CasoDiferencia): void {
    this.caso.set(c); this.valorCorregido = c.valorObservado; this.fuente = ''; this.resolucion = ''; this.errorCaso.set('');
  }
  cerrarCaso(): void { if (!this.busy()) this.caso.set(null); }

  verFicha(c: CasoDiferencia): void { this.caso.set(null); this.abrirFicha.emit(c.motocicletaId); }

  resolver(): void {
    const c = this.caso();
    if (!c || this.busy() || !this.valorCorregido.trim() || !this.fuente.trim() || !this.resolucion.trim()) return;
    this.busy.set(true); this.errorCaso.set('');
    this.http.post(`/api/v1/diferencias/${c.id}/resolucion`, { valorCorregido: this.valorCorregido.trim(),
      fuente: this.fuente.trim(), resolucion: this.resolucion.trim() }).subscribe({
      next: () => { this.busy.set(false); this.caso.set(null); this.cargar(this.pagina()); },
      error: e => { this.busy.set(false); this.errorCaso.set(apiError(e)); }
    });
  }
}

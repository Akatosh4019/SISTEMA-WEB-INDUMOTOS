import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight, LucideBike, LucideCalendarDays, LucideCheck, LucideCircleAlert, LucideClipboardList,
  LucideFileText, LucideFlag, LucideHash, LucideHistory, LucideMapPin, LucidePencil, LucideShieldCheck,
  LucideToggleRight, LucideUserRound, LucideWrench
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';
import { CAMPOS_FICHA, estadoMoto } from '../../../../core/models/estados-moto.model';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { FichaDialogApi } from '../../data/ficha-dialog.api';
import { Ficha, Guia, Unidad, Evento, Opcion, Accion, Caracteristicas, COMBUSTIBLES, TRANSMISIONES } from '../../models/ficha-dialog.model';


/**
 * Ficha única de una motocicleta: datos de identificación, estado y ubicación,
 * guía de origen e historial. Las acciones aparecen según los permisos de la cuenta.
 */
@Component({
  selector: 'app-ficha-dialog',
  imports: [DatePipe, FormsModule, RouterLink, ModalComponent,
    LucideArrowRight, LucideCalendarDays, LucideCheck, LucideCircleAlert, LucideClipboardList, LucideFileText,
    LucideFlag, LucideHash, LucideHistory, LucideMapPin, LucidePencil, LucideShieldCheck, LucideToggleRight,
    LucideUserRound, LucideWrench],
  templateUrl: './ficha-dialog.component.html',
  styleUrl: './ficha-dialog.component.css'
})
export class FichaDialogComponent {
  private readonly api = inject(FichaDialogApi);
  readonly auth = inject(AuthService);

  readonly id = input.required<number>();
  readonly cerrar = output<void>();
  /** Se emite cuando la ficha o su estado cambian, para refrescar listas. */
  readonly cambiado = output<void>();

  readonly iconoMoto = LucideBike;
  readonly campos = CAMPOS_FICHA;
  readonly estadoMoto = estadoMoto;

  readonly ficha = signal<Ficha | null>(null);
  readonly guia = signal<Guia | null>(null);
  readonly unidad = signal<Unidad | null>(null);
  readonly eventos = signal<Evento[]>([]);
  readonly error = signal('');
  readonly exito = signal('');
  readonly busy = signal(false);
  readonly accion = signal<Accion>(null);
  readonly opciones = signal<Opcion[]>([]);
  readonly cargando = signal(true);
  readonly caracteristicas = signal<Caracteristicas | null>(null);
  readonly transmisiones = TRANSMISIONES;
  readonly combustibles = COMBUSTIBLES;

  readonly puedeVerFicha = computed(() => this.auth.can('INVENTARIO_CONSULTAR'));
  readonly puedeVerEstado = computed(() => this.auth.can('DISPONIBILIDAD_CONSULTAR'));
  readonly marca = computed(() => this.ficha()?.marca ?? this.unidad()?.marca ?? '');
  readonly modelo = computed(() => this.ficha()?.modelo ?? this.unidad()?.modelo ?? '');
  readonly color = computed(() => this.ficha()?.color ?? this.unidad()?.color ?? '');
  readonly chasis = computed(() => this.ficha()?.chasisCompleto ?? this.unidad()?.chasis ?? '');
  readonly titulo = computed(() => this.marca() ? `${this.marca()} ${this.modelo()}` : 'Cargando ficha…');
  readonly subtitulo = computed(() => this.chasis() ? `Chasis ${this.chasis()} · ${this.color()}` : '');
  readonly marcas = computed(() => [...new Set(this.opciones().map(o => o.marca))]);

  readonly puedeEditar = computed(() => this.auth.can('FICHAS_EDITAR') && !!this.ficha());
  readonly puedeEditarCaracteristicas = computed(() => this.auth.can('FICHAS_EDITAR') && !!this.caracteristicas());
  readonly puedeCambiarEstado = computed(() => {
    const u = this.unidad();
    return this.auth.can('DISPONIBILIDAD_CAMBIAR') && !!u && u.estado !== 'VENDIDA' && u.estado !== 'EN_TRANSITO';
  });
  readonly puedeReportar = computed(() => this.auth.can('DIFERENCIAS_REPORTAR') && (!!this.ficha() || !!this.unidad()));

  cambios = { marca: '', modelo: '', color: '', chasisCompleto: '', numeroMotor: '', dua: '', itemDua: '' };
  nuevoEstado: 'BLOQUEADA' | 'HABILITADA' = 'BLOQUEADA';
  motivo = '';
  carac = { anio: '', cilindrada: '', transmision: '', combustible: '', descripcion: '' };
  errorCarac = '';
  campoReporte = 'chasisCompleto';
  valorObservado = '';
  descripcion = '';

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.cargar(id));
    });
  }

  private cargar(id: number): void {
    this.accion.set(null); this.ficha.set(null); this.guia.set(null); this.unidad.set(null); this.caracteristicas.set(null);
    this.eventos.set([]); this.error.set(''); this.exito.set(''); this.cargando.set(true);
    let pendientes = 0;
    const listo = () => { if (--pendientes <= 0) this.cargando.set(false); };
    if (this.puedeVerFicha()) {
      pendientes++;
      this.api.ficha(id).subscribe({
        next: ficha => {
          this.ficha.set(ficha);
          this.api.guia(ficha.llegadaId).subscribe({
            next: guia => this.guia.set(guia), error: () => this.guia.set(null)
          });
          this.cargarCaracteristicas(id);
          listo();
        },
        error: err => { this.error.set(apiError(err)); listo(); }
      });
    }
    if (this.puedeVerEstado()) {
      pendientes++;
      this.cargarEstado(id, listo);
    }
    if (!pendientes) this.cargando.set(false);
  }

  private cargarEstado(id: number, alTerminar?: () => void): void {
    this.api.disponibilidad(id).subscribe({
      next: unidad => { this.unidad.set(unidad); alTerminar?.(); },
      error: err => { this.error.set(apiError(err)); alTerminar?.(); }
    });
    this.api.historialDisponibilidad(id).subscribe({
      next: eventos => this.eventos.set(eventos), error: () => this.eventos.set([])
    });
  }

  /** Ficha ampliada: si falla, el resto de la ficha se sigue mostrando. */
  private cargarCaracteristicas(id: number): void {
    this.api.caracteristicas(id).subscribe({
      next: c => this.caracteristicas.set(c), error: () => this.caracteristicas.set(null)
    });
  }

  // ---------- Acciones ----------

  abrirAccion(accion: Accion): void {
    this.error.set(''); this.exito.set('');
    if (this.accion() === accion) { this.accion.set(null); return; }
    if (accion === 'editar') {
      const f = this.ficha(); if (!f) return;
      this.cambios = { marca: f.marca, modelo: f.modelo, color: f.color, chasisCompleto: f.chasisCompleto,
        numeroMotor: f.numeroMotor, dua: f.dua, itemDua: f.itemDua };
      if (!this.opciones().length) this.api.combinaciones().subscribe({
        next: opciones => this.opciones.set(opciones), error: err => this.error.set(apiError(err))
      });
    }
    if (accion === 'caracteristicas') {
      const d = this.caracteristicas()?.datos; if (!d) return;
      this.carac = { anio: d.anio?.toString() ?? '', cilindrada: d.cilindrada?.toString() ?? '',
        transmision: d.transmision ?? '', combustible: d.combustible ?? '', descripcion: d.descripcion ?? '' };
      this.errorCarac = '';
    }
    if (accion === 'estado') {
      this.nuevoEstado = this.unidad()?.estado === 'BLOQUEADA' ? 'HABILITADA' : 'BLOQUEADA';
      this.motivo = '';
    }
    if (accion === 'reportar') { this.campoReporte = 'chasisCompleto'; this.valorObservado = ''; this.descripcion = ''; }
    this.accion.set(accion);
  }

  modelos(marca: string): string[] { return [...new Set(this.opciones().filter(o => o.marca === marca).map(o => o.modelo))]; }
  colores(marca: string, modelo: string): string[] {
    return [...new Set(this.opciones().filter(o => o.marca === marca && o.modelo === modelo).map(o => o.color))];
  }

  guardarEdicion(): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.api.editar(this.id(), this.cambios).subscribe({
      next: ficha => { this.ficha.set(ficha); this.busy.set(false); this.accion.set(null);
        this.exito.set('Ficha actualizada.'); this.cambiado.emit(); },
      error: err => { this.error.set(apiError(err)); this.busy.set(false); }
    });
  }

  /** Mismas reglas que la API y el móvil: todo es opcional, año 1900–2100 y cilindrada 1–5000 cc. */
  validarCaracteristicas(): string {
    const anio = this.carac.anio.trim(), cc = this.carac.cilindrada.trim();
    if (anio && (!/^\d{4}$/.test(anio) || +anio < 1900 || +anio > 2100)) return 'El año debe estar entre 1900 y 2100.';
    if (cc && (!/^\d{1,4}$/.test(cc) || +cc < 1 || +cc > 5000)) return 'La cilindrada debe estar entre 1 y 5000 cc.';
    if (this.carac.descripcion.trim().length > 2000) return 'La descripción admite hasta 2000 caracteres.';
    return '';
  }

  guardarCaracteristicas(): void {
    const actual = this.caracteristicas();
    if (this.busy() || !actual) return;
    this.errorCarac = this.validarCaracteristicas();
    if (this.errorCarac) return;
    const c = this.carac, texto = (v: string) => v.trim() || null;
    this.busy.set(true); this.error.set('');
    this.api.guardarCaracteristicas(this.id(), { anio: c.anio.trim() ? +c.anio : null, cilindrada: c.cilindrada.trim() ? +c.cilindrada : null,
      transmision: texto(c.transmision), combustible: texto(c.combustible), descripcion: texto(c.descripcion),
      version: actual.datos.version }).subscribe({
      next: guardada => { this.caracteristicas.set(guardada); this.busy.set(false); this.accion.set(null);
        this.exito.set('Características guardadas.'); this.cambiado.emit(); },
      error: err => {
        this.busy.set(false); this.error.set(apiError(err));
        // Si otra persona guardó antes, se traen sus datos para volver a revisar.
        if (err?.status === 409) { this.accion.set(null); this.cargarCaracteristicas(this.id()); }
      }
    });
  }

  guardarEstado(): void {
    if (this.busy() || !this.motivo.trim()) return;
    this.busy.set(true); this.error.set('');
    this.api.cambiarDisponibilidad(this.id(), this.nuevoEstado, this.motivo.trim()).subscribe({
      next: unidad => { this.unidad.set(unidad); this.busy.set(false); this.accion.set(null);
        this.exito.set('Estado actualizado.'); this.cargarEstado(this.id()); this.cambiado.emit(); },
      error: err => { this.error.set(apiError(err)); this.busy.set(false); }
    });
  }

  reportar(): void {
    if (this.busy() || !this.valorObservado.trim() || !this.descripcion.trim()) return;
    this.busy.set(true); this.error.set('');
    this.api.reportarDiferencia({ motocicletaId: this.id(), campo: this.campoReporte, valorObservado: this.valorObservado.trim(), descripcion: this.descripcion.trim() }).subscribe({
      next: () => { this.busy.set(false); this.accion.set(null);
        this.exito.set('Diferencia enviada a Inventarios. La moto queda en revisión.');
        if (this.puedeVerEstado()) this.cargarEstado(this.id());
        this.cambiado.emit(); },
      error: err => { this.error.set(apiError(err)); this.busy.set(false); }
    });
  }

  cerrarModal(): void { if (!this.busy()) this.cerrar.emit(); }
}

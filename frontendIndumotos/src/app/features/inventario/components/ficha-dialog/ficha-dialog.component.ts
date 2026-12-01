import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight, LucideBike, LucideCalendarDays, LucideCheck, LucideCircleAlert, LucideClipboardList,
  LucideFileText, LucideFlag, LucideHash, LucideHistory, LucideMapPin, LucidePencil, LucideShieldCheck,
  LucideToggleRight, LucideUserRound, LucideWrench, LucideCamera, LucideTrash2
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';
import { CAMPOS_FICHA, estadoMoto } from '../../../../core/models/estados-moto.model';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { FichaDialogApi } from '../../data/ficha-dialog.api';
import { Ficha, Guia, Unidad, Evento, Opcion, Accion, Caracteristicas, CambioCaracteristicas, COMBUSTIBLES, TRANSMISIONES,
  FotoMoto, FOTOS_MAXIMO, FOTO_MAX_BYTES } from '../../models/ficha-dialog.model';

/**
 * Ficha única de una motocicleta: datos de identificación, estado y ubicación,
 * guía de origen e historial. Las acciones aparecen según los permisos de la cuenta.
 */
@Component({
  selector: 'app-ficha-dialog',
  imports: [DatePipe, FormsModule, RouterLink, ModalComponent,
    LucideArrowRight, LucideCalendarDays, LucideCheck, LucideCircleAlert, LucideClipboardList, LucideFileText,
    LucideFlag, LucideHash, LucideHistory, LucideMapPin, LucidePencil, LucideShieldCheck, LucideToggleRight,
    LucideUserRound, LucideWrench, LucideCamera, LucideTrash2],
  templateUrl: './ficha-dialog.component.html',
  styleUrl: './ficha-dialog.component.css',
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
  readonly historialCarac = signal<CambioCaracteristicas[] | null>(null);
  // ---------- Fotografías de la moto ----------
  readonly fotosMaximo = FOTOS_MAXIMO;
  readonly fotos = computed(() => this.caracteristicas()?.fotos ?? []);
  /** Direcciones locales (blob) de cada foto ya descargada, por id. */
  readonly fotoUrls = signal<Record<number, string>>({});
  readonly quitandoFoto = signal<FotoMoto | null>(null);
  readonly errorFoto = signal('');
  readonly puedeEditarFotos = computed(() => this.auth.can('FICHAS_EDITAR') && !!this.caracteristicas());
  readonly verHistorialCarac = signal(false);
  /** Año máximo: el siguiente al actual (un modelo puede salir con el año que viene). */
  readonly anioMaximo = new Date().getFullYear() + 1;
  readonly catalogo = computed(() => this.caracteristicas()?.catalogo ?? null);
  readonly resumenCatalogo = computed(() => {
    const c = this.catalogo(); if (!c) return '';
    return [c.motorizacion === 'ELECTRICA' ? 'Eléctrica' : c.motorizacion === 'COMBUSTION' ? 'Combustión' : null,
      c.cilindrada !== null ? `${c.cilindrada} cc` : null, c.transmision].filter(Boolean).join(' · ');
  });
  /** Combustibles posibles según la motorización del modelo. */
  readonly combustibles = computed(() => {
    const m = this.catalogo()?.motorizacion;
    return m === 'ELECTRICA' ? ['Eléctrica'] : m === 'COMBUSTION' ? COMBUSTIBLES.filter(c => c !== 'Eléctrica') : COMBUSTIBLES;
  });
  readonly cilindradaFija = computed(() => this.catalogo()?.cilindrada ?? null);
  readonly transmisionFija = computed(() => this.catalogo()?.transmisionTipo ?? null);
  readonly combustibleFijo = computed(() => this.catalogo()?.motorizacion === 'ELECTRICA' ? 'Eléctrica' : null);

  readonly puedeVerFicha = computed(() => this.auth.can('INVENTARIO_CONSULTAR'));
  readonly puedeVerEstado = computed(() => this.auth.can('DISPONIBILIDAD_CONSULTAR'));
  readonly marca = computed(() => this.ficha()?.marca ?? this.unidad()?.marca ?? '');
  readonly modelo = computed(() => this.ficha()?.modelo ?? this.unidad()?.modelo ?? '');
  readonly color = computed(() => this.ficha()?.color ?? this.unidad()?.color ?? '');
  readonly chasis = computed(() => this.ficha()?.chasisCompleto ?? this.unidad()?.chasis ?? '');
  readonly titulo = computed(() =>
    this.marca() ? `${this.marca()} ${this.modelo()}` : 'Cargando ficha…',
  );
  readonly subtitulo = computed(() =>
    this.chasis() ? `Chasis ${this.chasis()} · ${this.color()}` : '',
  );
  readonly marcas = computed(() => [...new Set(this.opciones().map((o) => o.marca))]);

  readonly puedeEditar = computed(() => this.auth.can('FICHAS_EDITAR') && !!this.ficha());
  readonly puedeEditarCaracteristicas = computed(() => this.auth.can('FICHAS_EDITAR') && !!this.caracteristicas());
  readonly puedeCambiarEstado = computed(() => {
    const u = this.unidad();
    return (
      this.auth.can('DISPONIBILIDAD_CAMBIAR') &&
      !!u &&
      u.estado !== 'VENDIDA' &&
      u.estado !== 'EN_TRANSITO'
    );
  });
  readonly puedeReportar = computed(
    () => this.auth.can('DIFERENCIAS_REPORTAR') && (!!this.ficha() || !!this.unidad()),
  );

  cambios = {
    marca: '',
    modelo: '',
    color: '',
    chasisCompleto: '',
    numeroMotor: '',
    dua: '',
    itemDua: '',
  };
  nuevoEstado: 'BLOQUEADA' | 'HABILITADA' = 'BLOQUEADA';
  motivo = '';
  carac = { anio: '', cilindrada: '', transmision: '', combustible: '', descripcion: '' };
  errorCarac = '';
  campoReporte = 'chasisCompleto';
  valorObservado = '';
  descripcion = '';

  constructor() {
    // Al cerrar la ficha se liberan las fotos descargadas.
    inject(DestroyRef).onDestroy(() => this.liberarFotos());
    effect(() => {
      const id = this.id();
      untracked(() => this.cargar(id));
    });
  }

  private cargar(id: number): void {
    this.accion.set(null); this.ficha.set(null); this.guia.set(null); this.unidad.set(null); this.caracteristicas.set(null);
    this.historialCarac.set(null); this.verHistorialCarac.set(false);
    this.eventos.set([]); this.error.set(''); this.exito.set(''); this.cargando.set(true);
    let pendientes = 0;
    const listo = () => {
      if (--pendientes <= 0) this.cargando.set(false);
    };
    if (this.puedeVerFicha()) {
      pendientes++;
      this.api.ficha(id).subscribe({
        next: (ficha) => {
          this.ficha.set(ficha);
          this.api.guia(ficha.llegadaId).subscribe({
            next: (guia) => this.guia.set(guia),
            error: () => this.guia.set(null),
          });
          this.cargarCaracteristicas(id);
          listo();
        },
        error: (err) => {
          this.error.set(apiError(err));
          listo();
        },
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
      next: (unidad) => {
        this.unidad.set(unidad);
        alTerminar?.();
      },
      error: (err) => {
        this.error.set(apiError(err));
        alTerminar?.();
      },
    });
    this.api.historialDisponibilidad(id).subscribe({
      next: (eventos) => this.eventos.set(eventos),
      error: () => this.eventos.set([]),
    });
  }

  /** Ficha ampliada: si falla, el resto de la ficha se sigue mostrando. */
  private cargarCaracteristicas(id: number): void {
    this.api.caracteristicas(id).subscribe({
      next: c => { this.aplicarCaracteristicas(c); this.historialCarac.set(null); this.verHistorialCarac.set(false); },
      error: () => this.caracteristicas.set(null)
    });
  }

  /** Guarda la ficha y descarga las fotos que aún no se tienen (las quitadas se liberan). */
  private aplicarCaracteristicas(c: Caracteristicas): void {
    this.caracteristicas.set(c);
    const fotos = c.fotos ?? [];
    const vigentes = new Set(fotos.map(f => f.id));
    const urls = { ...this.fotoUrls() };
    for (const id of Object.keys(urls).map(Number)) if (!vigentes.has(id)) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    this.fotoUrls.set(urls);
    const moto = this.id();
    for (const f of fotos) if (!urls[f.id]) this.api.foto(moto, f.id).subscribe({
      next: blob => { if (this.id() === moto) this.fotoUrls.update(u => ({ ...u, [f.id]: URL.createObjectURL(blob) })); },
      error: () => this.errorFoto.set('No se pudo mostrar una de las fotos.')
    });
  }

  private liberarFotos(): void {
    Object.values(this.fotoUrls()).forEach(url => URL.revokeObjectURL(url));
    this.fotoUrls.set({});
  }

  /** Mismas reglas que la API y el móvil: JPG o PNG de hasta 5 MB, máximo 3 por moto. */
  adjuntarFoto(entrada: HTMLInputElement): void {
    const archivo = entrada.files?.[0];
    entrada.value = '';
    if (!archivo || this.busy()) return;
    this.errorFoto.set('');
    if (!['image/jpeg', 'image/png'].includes(archivo.type)) { this.errorFoto.set('Usa una foto JPG o PNG.'); return; }
    if (archivo.size > FOTO_MAX_BYTES) { this.errorFoto.set('La foto debe pesar como máximo 5 MB.'); return; }
    if (this.fotos().length >= FOTOS_MAXIMO) { this.errorFoto.set(`La moto ya tiene ${FOTOS_MAXIMO} fotos. Quita una para adjuntar otra.`); return; }
    this.busy.set(true); this.exito.set('');
    this.api.adjuntarFoto(this.id(), archivo).subscribe({
      next: c => { this.aplicarCaracteristicas(c); this.busy.set(false); this.exito.set('Foto adjunta.'); this.cambiado.emit(); },
      error: err => { this.busy.set(false); this.errorFoto.set(apiError(err)); }
    });
  }

  quitarFoto(): void {
    const foto = this.quitandoFoto();
    if (!foto || this.busy()) return;
    this.busy.set(true); this.errorFoto.set(''); this.exito.set('');
    this.api.quitarFoto(this.id(), foto.id).subscribe({
      next: c => { this.quitandoFoto.set(null); this.aplicarCaracteristicas(c); this.busy.set(false); this.exito.set('Foto quitada.'); this.cambiado.emit(); },
      error: err => { this.quitandoFoto.set(null); this.busy.set(false); this.errorFoto.set(apiError(err)); }
    });
  }

  /** Una moto eléctrica (por catálogo o por el combustible elegido) no tiene cilindrada. */
  tieneCilindrada(): boolean { return this.combustibleFijo() === null && this.carac.combustible !== 'Eléctrica'; }

  /** Valor que se muestra: el de la unidad o, si no lo registra, el que define el catálogo. */
  cilindradaVisible(c: Caracteristicas): string {
    const combustible = c.datos.combustible ?? (c.catalogo.motorizacion === 'ELECTRICA' ? 'Eléctrica' : null);
    if (combustible === 'Eléctrica') return 'No aplica (eléctrica)';
    const cc = c.datos.cilindrada ?? c.catalogo.cilindrada;
    return cc !== null ? `${cc} cc` : '';
  }

  alternarHistorialCarac(): void {
    if (this.verHistorialCarac()) { this.verHistorialCarac.set(false); return; }
    this.verHistorialCarac.set(true);
    if (this.historialCarac() === null) this.api.historialCaracteristicas(this.id()).subscribe({
      next: cambios => this.historialCarac.set(cambios), error: err => { this.error.set(apiError(err)); this.verHistorialCarac.set(false); }
    });
  }

  resumenCambio(c: CambioCaracteristicas): string {
    const d = c.datos;
    return [d.anio !== null ? `Año ${d.anio}` : null, d.cilindrada !== null ? `${d.cilindrada} cc` : null,
      d.transmision, d.combustible].filter(Boolean).join(' · ') || 'Sin datos técnicos';
  }

  // ---------- Acciones ----------

  abrirAccion(accion: Accion): void {
    this.error.set('');
    this.exito.set('');
    if (this.accion() === accion) {
      this.accion.set(null);
      return;
    }
    if (accion === 'editar') {
      const f = this.ficha();
      if (!f) return;
      this.cambios = {
        marca: f.marca,
        modelo: f.modelo,
        color: f.color,
        chasisCompleto: f.chasisCompleto,
        numeroMotor: f.numeroMotor,
        dua: f.dua,
        itemDua: f.itemDua,
      };
      if (!this.opciones().length)
        this.api.combinaciones().subscribe({
          next: (opciones) => this.opciones.set(opciones),
          error: (err) => this.error.set(apiError(err)),
        });
    }
    if (accion === 'caracteristicas') {
      const d = this.caracteristicas()?.datos; if (!d) return;
      // Lo que define el catálogo del modelo se toma de allí y no se puede cambiar.
      const combustible = this.combustibleFijo() ?? (d.combustible && this.combustibles().includes(d.combustible) ? d.combustible : '');
      this.carac = { anio: d.anio?.toString() ?? '', cilindrada: (d.cilindrada ?? this.cilindradaFija())?.toString() ?? '',
        transmision: this.transmisionFija() ?? d.transmision ?? '', combustible, descripcion: d.descripcion ?? '' };
      this.errorCarac = '';
    }
    if (accion === 'estado') {
      this.nuevoEstado = this.unidad()?.estado === 'BLOQUEADA' ? 'HABILITADA' : 'BLOQUEADA';
      this.motivo = '';
    }
    if (accion === 'reportar') {
      this.campoReporte = 'chasisCompleto';
      this.valorObservado = '';
      this.descripcion = '';
    }
    this.accion.set(accion);
  }

  modelos(marca: string): string[] {
    return [
      ...new Set(
        this.opciones()
          .filter((o) => o.marca === marca)
          .map((o) => o.modelo),
      ),
    ];
  }
  colores(marca: string, modelo: string): string[] {
    return [
      ...new Set(
        this.opciones()
          .filter((o) => o.marca === marca && o.modelo === modelo)
          .map((o) => o.color),
      ),
    ];
  }

  guardarEdicion(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.api.editar(this.id(), this.cambios).subscribe({
      next: (ficha) => {
        this.ficha.set(ficha);
        this.busy.set(false);
        this.accion.set(null);
        this.exito.set('Ficha actualizada.');
        this.cambiado.emit();
      },
      error: (err) => {
        this.error.set(apiError(err));
        this.busy.set(false);
      },
    });
  }

  /** Mismas reglas que la API y el móvil: todo es opcional, año 1900 al año siguiente y cilindrada 1–5000 cc. */
  validarCaracteristicas(): string {
    const anio = this.carac.anio.trim(), cc = this.tieneCilindrada() ? this.carac.cilindrada.trim() : '';
    if (anio && (!/^\d{4}$/.test(anio) || +anio < 1900 || +anio > this.anioMaximo)) return `El año debe estar entre 1900 y ${this.anioMaximo}.`;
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
    // Se envía lo que fija el catálogo; una moto eléctrica va sin cilindrada.
    const combustible = this.combustibleFijo() ?? texto(c.combustible);
    const cilindrada = combustible === 'Eléctrica' ? null : this.cilindradaFija() ?? (c.cilindrada.trim() ? +c.cilindrada : null);
    this.busy.set(true); this.error.set('');
    this.api.guardarCaracteristicas(this.id(), { anio: c.anio.trim() ? +c.anio : null, cilindrada,
      transmision: this.transmisionFija() ?? texto(c.transmision), combustible, descripcion: texto(c.descripcion),
      version: actual.datos.version }).subscribe({
      next: guardada => { this.aplicarCaracteristicas(guardada); this.busy.set(false); this.accion.set(null);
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
    this.busy.set(true);
    this.error.set('');
    this.api.cambiarDisponibilidad(this.id(), this.nuevoEstado, this.motivo.trim()).subscribe({
      next: (unidad) => {
        this.unidad.set(unidad);
        this.busy.set(false);
        this.accion.set(null);
        this.exito.set('Estado actualizado.');
        this.cargarEstado(this.id());
        this.cambiado.emit();
      },
      error: (err) => {
        this.error.set(apiError(err));
        this.busy.set(false);
      },
    });
  }

  reportar(): void {
    if (this.busy() || !this.valorObservado.trim() || !this.descripcion.trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.api
      .reportarDiferencia({
        motocicletaId: this.id(),
        campo: this.campoReporte,
        valorObservado: this.valorObservado.trim(),
        descripcion: this.descripcion.trim(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.accion.set(null);
          this.exito.set('Diferencia enviada a Inventarios. La moto queda en revisión.');
          if (this.puedeVerEstado()) this.cargarEstado(this.id());
          this.cambiado.emit();
        },
        error: (err) => {
          this.error.set(apiError(err));
          this.busy.set(false);
        },
      });
  }

  cerrarModal(): void {
    if (!this.busy()) this.cerrar.emit();
  }
}

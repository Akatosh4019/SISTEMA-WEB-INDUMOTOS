import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import {
  LucideArrowRight,
  LucideCalendarCheck,
  LucideCalendarDays,
  LucideCamera,
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideClipboardList,
  LucideExternalLink,
  LucideEye,
  LucideFileText,
  LucideHistory,
  LucideImageUp,
  LucideInfo,
  LucideMessageSquareText,
  LucidePackage,
  LucidePackageCheck,
  LucidePencil,
  LucidePlus,
  LucideRotateCcw,
  LucideShieldCheck,
  LucideTrash2,
  LucideTriangleAlert,
  LucideTruck,
  LucideUserRound,
  LucideX,
  LucideBike,
  LucideHash,
  LucideScanSearch,
  LucideMaximize2,
} from '@lucide/angular';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import {
  FilterBarComponent,
  FilterChip,
} from '../../../../shared/components/filter-bar/filter-bar.component';
import { LlegadasApi } from '../../data/llegadas.api';
import {
  Llegada,
  FichaVinculada,
  DetalleLlegada,
  PaginaLlegadas,
  GuiaImagen,
  FotoVisible,
  GuiaPapelera,
  EventoGuia,
  RetiroHistorico,
} from '../../models/llegadas.model';

@Component({
  selector: 'app-llegadas-page',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ModalComponent,
    FilterBarComponent,
    LucideArrowRight,
    LucideCalendarCheck,
    LucideCalendarDays,
    LucideCamera,
    LucideCheck,
    LucideChevronLeft,
    LucideChevronRight,
    LucideClipboardList,
    LucideExternalLink,
    LucideEye,
    LucideFileText,
    LucideHistory,
    LucideImageUp,
    LucideInfo,
    LucideMessageSquareText,
    LucidePackage,
    LucidePackageCheck,
    LucidePencil,
    LucidePlus,
    LucideRotateCcw,
    LucideShieldCheck,
    LucideTrash2,
    LucideTriangleAlert,
    LucideUserRound,
    LucideX,
    LucideBike,
    LucideHash,
    LucideScanSearch,
    LucideMaximize2,
  ],
  templateUrl: './llegadas.page.html',
  styleUrl: './llegadas.page.css',
})
export class LlegadasPage implements OnInit, OnDestroy {
  private readonly api = inject(LlegadasApi);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  /** Carga del listado de guías. */
  readonly searchBusy = signal(false);
  /** Carga del detalle de una guía; independiente del listado. */
  readonly detailBusy = signal(false);
  readonly detailError = signal('');
  readonly error = signal('');
  readonly fieldErrors = signal<
    Partial<Record<'numeroGuia' | 'cantidadDeclarada' | 'cantidadRecibida' | 'imagenes', string>>
  >({});
  readonly searchError = signal('');
  readonly result = signal<Llegada | null>(null);
  readonly detail = signal<DetalleLlegada | null>(null);
  readonly nuevaAbierta = signal(false);
  readonly detalleAbierto = signal(false);
  readonly fotos = signal<FotoVisible[]>([]);
  readonly fotosCargando = signal(false);
  readonly fotosError = signal('');
  readonly paginaLlegadas = signal<PaginaLlegadas | null>(null);
  readonly filtrosAbiertos = signal(false);
  readonly papeleraAbierta = signal(false);
  readonly papelera = signal<GuiaPapelera[]>([]);
  readonly retiros = signal<RetiroHistorico[]>([]);
  readonly paginaRetiros = signal(0);
  readonly historial = signal<EventoGuia[]>([]);
  readonly correccionError = signal('');
  readonly correccionBusy = signal(false);
  readonly retiroAbierto = signal(false);
  readonly confirmacionFotosAbierta = signal(false);
  readonly fotosEditando = signal(false);
  readonly fotosEdicionError = signal('');
  readonly vistaPreviaIndice = signal<number | null>(null);
  /** Foto de la guía ampliada dentro del detalle (visor). */
  readonly fotoAmpliada = signal<number | null>(null);
  /** Indica si el usuario está arrastrando archivos sobre la zona de carga. */
  readonly arrastrando = signal(false);
  /** Íconos usados por los modales. */
  readonly iconos = {
    guia: LucideFileText,
    nueva: LucideTruck,
    papelera: LucideTrash2,
    foto: LucideCamera,
    alerta: LucideTriangleAlert,
    editar: LucideImageUp,
    ver: LucideScanSearch,
  };
  readonly estados = [
    { value: '', label: 'Todas' },
    { value: 'PENDIENTE', label: 'Pendientes' },
    { value: 'CONFIRMADA', label: 'Confirmadas' },
  ] as const;
  fotosPendientes: File[] = [];
  fotosPendientesUrls: string[] = [];
  motivoRetiro = '';
  retiroGuiaId: number | null = null;
  retiroNumeroGuia = '';
  private guiaEnRetiro: Llegada | null = null;
  private consultaListado = 0;
  private consultaDetalle = 0;
  /** Peticiones en curso: se cancelan al reemplazarlas o al cerrar. */
  private listadoEnCurso?: Subscription;
  private detalleEnCurso = new Subscription();
  private temporizador?: ReturnType<typeof setTimeout>;
  imagenes: File[] = [];
  vistasPrevias: string[] = [];
  form: {
    numeroGuia: string;
    cantidadDeclarada: number | null;
    cantidadRecibida: number | null;
    observacion: string;
  } = { numeroGuia: '', cantidadDeclarada: 1, cantidadRecibida: 1, observacion: '' };
  numeroGuia = '';
  fechaFiltro = '';
  receptorFiltro = '';
  estadoFiltro = '';

  ngOnInit(): void {
    if (!this.auth.can('INVENTARIO_CONSULTAR')) return;
    this.listar(0);
    this.route.queryParamMap.subscribe((params) => {
      const id = Number(params.get('id'));
      if (Number.isSafeInteger(id) && id > 0) {
        this.api.llegada(id).subscribe({
          next: (llegada) => this.abrir(llegada),
          error: (err) => this.searchError.set(this.message(err)),
        });
      }
    });
  }
  ngOnDestroy(): void {
    clearTimeout(this.temporizador);
    this.listadoEnCurso?.unsubscribe();
    this.detalleEnCurso.unsubscribe();
    this.limpiarFotos();
    this.descartarFotosPendientes();
  }

  /** Cancela el detalle, sus fotos e historial pendientes. */
  private cancelarDetalle(): void {
    this.detalleEnCurso.unsubscribe();
    this.detalleEnCurso = new Subscription();
  }

  abrirNueva(): void {
    this.resetearNueva();
    this.nuevaAbierta.set(true);
  }
  cerrarNueva(): void {
    if (!this.busy()) {
      this.nuevaAbierta.set(false);
      this.resetearNueva();
    }
  }

  private resetearNueva(): void {
    this.vistaPreviaIndice.set(null);
    this.vistasPrevias.forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    this.vistasPrevias = [];
    this.form = { numeroGuia: '', cantidadDeclarada: 1, cantidadRecibida: 1, observacion: '' };
    this.imagenes = [];
    this.error.set('');
    this.fieldErrors.set({});
  }

  seleccionarImagenes(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const nuevas = Array.from(input.files ?? []);
    input.value = '';
    if (!nuevas.length) return;
    if (this.imagenes.length + nuevas.length > 3) {
      this.fieldErrors.update((actual) => ({
        ...actual,
        imagenes: 'Puedes adjuntar como máximo tres fotos.',
      }));
      return;
    }
    this.imagenes = [...this.imagenes, ...nuevas];
    this.vistasPrevias = [
      ...this.vistasPrevias,
      ...nuevas.map((foto) =>
        typeof URL.createObjectURL === 'function' ? URL.createObjectURL(foto) : '',
      ),
    ];
    this.fieldErrors.update((actual) => ({ ...actual, imagenes: this.errorImagenes() }));
  }

  quitarImagen(indice: number): void {
    const vista = this.vistaPreviaIndice();
    if (vista !== null)
      this.vistaPreviaIndice.set(vista === indice ? null : vista > indice ? vista - 1 : vista);
    if (this.vistasPrevias[indice]) URL.revokeObjectURL(this.vistasPrevias[indice]);
    this.vistasPrevias = this.vistasPrevias.filter((_, posicion) => posicion !== indice);
    this.imagenes = this.imagenes.filter((_, posicion) => posicion !== indice);
    this.fieldErrors.update((actual) => ({ ...actual, imagenes: undefined }));
  }

  abrirVistaPrevia(indice: number): void {
    if (this.vistasPrevias[indice]) this.vistaPreviaIndice.set(indice);
  }
  cerrarVistaPrevia(): void {
    this.vistaPreviaIndice.set(null);
  }

  private errorImagenes(): string | undefined {
    if (this.imagenes.length < 1 || this.imagenes.length > 3)
      return 'Adjunta entre una y tres fotos de la guía.';
    if (
      this.imagenes.some(
        (foto) =>
          !['image/jpeg', 'image/png'].includes(foto.type) ||
          foto.size < 1 ||
          foto.size > 5 * 1024 * 1024,
      )
    )
      return 'Cada foto debe ser JPG o PNG y pesar hasta 5 MB.';
    return undefined;
  }

  registrar(): void {
    this.error.set('');
    this.fieldErrors.set({});
    const errores: Partial<
      Record<'numeroGuia' | 'cantidadDeclarada' | 'cantidadRecibida' | 'imagenes', string>
    > = {};
    if (!this.form.numeroGuia.trim()) errores.numeroGuia = 'Ingresa el número de guía.';
    if (
      !Number.isSafeInteger(this.form.cantidadDeclarada) ||
      (this.form.cantidadDeclarada ?? 0) <= 0
    )
      errores.cantidadDeclarada = 'Ingresa una cantidad declarada entera mayor que cero.';
    if (!Number.isSafeInteger(this.form.cantidadRecibida) || (this.form.cantidadRecibida ?? 0) <= 0)
      errores.cantidadRecibida = 'Ingresa una cantidad recibida entera mayor que cero.';
    const errorImagenes = this.errorImagenes();
    if (errorImagenes) errores.imagenes = errorImagenes;
    if (Object.keys(errores).length) {
      this.fieldErrors.set(errores);
      this.error.set('Corrige los campos marcados.');
      return;
    }
    this.busy.set(true);
    const datos = new FormData();
    datos.append('numeroGuia', this.form.numeroGuia.trim());
    datos.append('cantidadDeclarada', String(this.form.cantidadDeclarada));
    datos.append('cantidadRecibida', String(this.form.cantidadRecibida));
    datos.append('observacion', this.form.observacion.trim());
    this.imagenes.forEach((imagen) => datos.append('imagenes', imagen, imagen.name));
    this.api.registrar(datos).subscribe({
      next: (llegada) => {
        this.result.set(llegada);
        this.busy.set(false);
        this.nuevaAbierta.set(false);
        this.resetearNueva();
        if (this.auth.can('INVENTARIO_CONSULTAR')) this.listar(0);
        if (this.auth.can('INVENTARIO_CONSULTAR')) this.abrir(llegada);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 400) {
          const details = error.error as { errores?: Record<string, string> } | null;
          const fields = details?.errores ?? {};
          this.fieldErrors.set({
            numeroGuia: fields['numeroGuia'],
            cantidadDeclarada: fields['cantidadDeclarada'],
            cantidadRecibida: fields['cantidadRecibida'],
            imagenes: fields['imagenes'],
          });
          const mensajeServidor = typeof error.error?.error === 'string' ? error.error.error : null;
          this.error.set(
            Object.keys(fields).length
              ? 'Corrige los campos marcados.'
              : (mensajeServidor ?? this.message(error)),
          );
        } else this.error.set(this.message(error));
        this.busy.set(false);
      },
    });
  }

  abrir(llegada: Llegada): void {
    this.cerrarEdicionFotos();
    this.limpiarFotos();
    this.cancelarDetalle();
    this.detalleAbierto.set(true);
    this.fotosError.set('');
    this.detailError.set('');
    this.detail.set(null);
    this.correccionError.set('');
    this.historial.set([]);
    const consulta = ++this.consultaDetalle;
    this.detailBusy.set(true);
    this.detalleEnCurso.add(
      this.api.detalle(llegada.id).subscribe({
        next: (detalle) => {
          if (consulta !== this.consultaDetalle) return;
          this.detail.set(detalle);
          this.detailBusy.set(false);
          this.cargarFotos(llegada.id, consulta);
          this.cargarHistorial(llegada.id);
        },
        error: (error: unknown) => {
          if (consulta !== this.consultaDetalle) return;
          this.detailError.set(this.message(error));
          this.detailBusy.set(false);
        },
      }),
    );
  }

  cerrarDetalle(): void {
    if (this.correccionBusy()) return;
    this.cerrarEdicionFotos();
    this.cancelarDetalle();
    ++this.consultaDetalle;
    this.detalleAbierto.set(false);
    this.detail.set(null);
    this.fotoAmpliada.set(null);
    this.detailBusy.set(false);
    this.detailError.set('');
    this.fotosCargando.set(false);
    this.limpiarFotos();
  }

  private cargarFotos(llegadaId: number, consulta: number): void {
    this.fotosCargando.set(true);
    this.detalleEnCurso.add(
      this.api.fotos(llegadaId).subscribe({
        next: (imagenes) => {
          if (consulta !== this.consultaDetalle) return;
          if (!imagenes.length) {
            this.fotosCargando.set(false);
            return;
          }
          let pendientes = imagenes.length;
          for (const imagen of imagenes) {
            this.detalleEnCurso.add(
              this.api.foto(llegadaId, imagen.id).subscribe({
                next: (blob) => {
                  if (consulta === this.consultaDetalle) {
                    this.fotos.update((actual) =>
                      [...actual, { ...imagen, url: URL.createObjectURL(blob) }].sort(
                        (a, b) => a.orden - b.orden,
                      ),
                    );
                  }
                  if (--pendientes === 0 && consulta === this.consultaDetalle)
                    this.fotosCargando.set(false);
                },
                error: () => {
                  if (consulta === this.consultaDetalle)
                    this.fotosError.set(
                      'No se pudo cargar una foto de la guía; las demás continúan disponibles.',
                    );
                  if (--pendientes === 0 && consulta === this.consultaDetalle)
                    this.fotosCargando.set(false);
                },
              }),
            );
          }
        },
        error: (error) => {
          if (consulta === this.consultaDetalle) {
            this.fotosError.set(this.message(error));
            this.fotosCargando.set(false);
          }
        },
      }),
    );
  }

  private limpiarFotos(): void {
    this.fotos().forEach((foto) => URL.revokeObjectURL(foto.url));
    this.fotos.set([]);
  }

  private cargarHistorial(id: number): void {
    this.detalleEnCurso.add(
      this.api.historial(id).subscribe({
        next: (eventos) => this.historial.set(eventos),
        error: () => this.historial.set([]),
      }),
    );
  }

  abrirPapelera(): void {
    this.papeleraAbierta.set(true);
    this.correccionError.set('');
    this.cargarPapelera();
    this.cargarRetiros(0);
  }

  private cargarPapelera(): void {
    this.api.papelera().subscribe({
      next: (guias) => this.papelera.set(guias),
      error: (error) => this.correccionError.set(this.message(error)),
    });
  }

  cargarRetiros(pagina: number): void {
    if (pagina < 0) return;
    this.api.retiros(pagina).subscribe({
      next: (eventos) => {
        this.retiros.set(eventos);
        this.paginaRetiros.set(pagina);
      },
      error: (error) => this.correccionError.set(this.message(error)),
    });
  }

  abrirRetiro(): void {
    const guia = this.detail()?.llegada;
    if (!guia) return;
    this.retiroGuiaId = guia.id;
    this.retiroNumeroGuia = guia.numeroGuia;
    this.guiaEnRetiro = guia;
    this.cerrarDetalle();
    this.motivoRetiro = '';
    this.correccionError.set('');
    this.retiroAbierto.set(true);
  }
  cerrarRetiro(): void {
    if (this.correccionBusy()) return;
    this.retiroAbierto.set(false);
    this.retiroGuiaId = null;
    this.retiroNumeroGuia = '';
    this.guiaEnRetiro = null;
    this.motivoRetiro = '';
    this.correccionError.set('');
  }
  cancelarRetiro(): void {
    if (this.correccionBusy()) return;
    const guia = this.guiaEnRetiro;
    this.cerrarRetiro();
    if (guia) this.abrir(guia);
  }

  retirar(): void {
    const id = this.retiroGuiaId;
    if (!id || this.motivoRetiro.trim().length < 10) {
      this.correccionError.set('Explica el motivo con al menos 10 caracteres.');
      return;
    }
    this.correccionBusy.set(true);
    this.correccionError.set('');
    this.api.retirar(id, this.motivoRetiro.trim()).subscribe({
      next: () => {
        this.correccionBusy.set(false);
        this.cerrarRetiro();
        this.listar(0);
      },
      error: (error) => {
        this.correccionBusy.set(false);
        this.correccionError.set(this.message(error));
      },
    });
  }

  restaurar(guia: GuiaPapelera): void {
    this.correccionBusy.set(true);
    this.correccionError.set('');
    this.api.restaurar(guia.id).subscribe({
      next: () => {
        this.correccionBusy.set(false);
        this.cargarPapelera();
        this.cargarRetiros(0);
        this.listar(0);
      },
      error: (error) => {
        this.correccionBusy.set(false);
        this.correccionError.set(this.message(error));
      },
    });
  }

  abrirEdicionFotos(): void {
    const detalle = this.detail();
    if (
      !this.auth.can('LLEGADAS_REGISTRAR') ||
      detalle?.llegada.estadoRegistro !== 'PENDIENTE' ||
      detalle.cantidadFichas !== 0 ||
      this.correccionBusy()
    )
      return;
    this.descartarFotosPendientes();
    this.fotosEditando.set(false);
    this.fotosEdicionError.set('');
    this.confirmacionFotosAbierta.set(true);
  }

  confirmarEdicionFotos(): void {
    const detalle = this.detail();
    if (
      !this.confirmacionFotosAbierta() ||
      !this.auth.can('LLEGADAS_REGISTRAR') ||
      detalle?.llegada.estadoRegistro !== 'PENDIENTE' ||
      detalle.cantidadFichas !== 0
    )
      return;
    this.confirmacionFotosAbierta.set(false);
    this.fotosEditando.set(true);
  }

  cerrarEdicionFotos(): void {
    if (this.correccionBusy()) return;
    this.confirmacionFotosAbierta.set(false);
    this.fotosEditando.set(false);
    this.fotosEdicionError.set('');
    this.descartarFotosPendientes();
  }

  seleccionarFotosCorreccion(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const nuevas = Array.from(input.files ?? []);
    input.value = '';
    if (!this.fotosEditando() || !nuevas.length) return;
    if (
      this.fotosPendientes.length + nuevas.length > 3 ||
      nuevas.some(
        (f) =>
          !['image/jpeg', 'image/png'].includes(f.type) || f.size < 1 || f.size > 5 * 1024 * 1024,
      )
    ) {
      this.fotosEdicionError.set(
        'Selecciona hasta tres fotos JPG o PNG, de 5 MB como máximo cada una.',
      );
      return;
    }
    this.fotosPendientes.push(...nuevas);
    this.fotosPendientesUrls.push(
      ...nuevas.map((foto) =>
        typeof URL.createObjectURL === 'function' ? URL.createObjectURL(foto) : '',
      ),
    );
    this.fotosEdicionError.set('');
  }

  quitarFotoCorreccion(indice: number): void {
    if (!this.fotosEditando() || this.correccionBusy()) return;
    const url = this.fotosPendientesUrls[indice];
    if (url) URL.revokeObjectURL(url);
    this.fotosPendientes.splice(indice, 1);
    this.fotosPendientesUrls.splice(indice, 1);
  }

  private descartarFotosPendientes(): void {
    this.fotosPendientesUrls.forEach((url) => {
      if (url) URL.revokeObjectURL(url);
    });
    this.fotosPendientes = [];
    this.fotosPendientesUrls = [];
  }

  guardarCorreccionFotos(): void {
    const detalle = this.detail();
    const id = detalle?.llegada.id;
    if (
      !this.fotosEditando() ||
      !id ||
      detalle?.llegada.estadoRegistro !== 'PENDIENTE' ||
      detalle.cantidadFichas !== 0 ||
      !this.auth.can('LLEGADAS_REGISTRAR') ||
      this.correccionBusy()
    )
      return;
    if (!this.fotosPendientes.length) {
      this.fotosEdicionError.set('Selecciona al menos una foto nueva antes de guardar.');
      return;
    }
    const datos = new FormData();
    this.fotosPendientes.forEach((foto) => datos.append('imagenes', foto, foto.name));
    this.correccionBusy.set(true);
    this.fotosEdicionError.set('');
    this.api.reemplazarFotos(id, datos).subscribe({
      next: () => {
        this.correccionBusy.set(false);
        this.cerrarEdicionFotos();
        this.limpiarFotos();
        this.cargarFotos(id, this.consultaDetalle);
        this.cargarHistorial(id);
      },
      error: (error) => {
        this.correccionBusy.set(false);
        this.fotosEdicionError.set(this.message(error));
      },
    });
  }

  // ---------- Filtros ----------

  buscarGuia(valor: string): void {
    this.numeroGuia = valor;
    this.alCambiarFiltro();
  }

  elegirEstado(valor: string): void {
    if (this.estadoFiltro === valor) return;
    this.estadoFiltro = valor;
    clearTimeout(this.temporizador);
    this.listar(0);
  }

  /** Filtros del panel avanzado que están en uso. */
  filtrosAvanzadosActivos(): number {
    return (this.fechaFiltro ? 1 : 0) + (this.receptorFiltro.trim() ? 1 : 0);
  }

  chipsActivos(): FilterChip[] {
    const chips: FilterChip[] = [];
    if (this.numeroGuia.trim())
      chips.push({ key: 'numeroGuia', label: 'Guía', value: this.numeroGuia.trim() });
    if (this.estadoFiltro)
      chips.push({
        key: 'estado',
        label: 'Estado',
        value: this.estadoFiltro === 'CONFIRMADA' ? 'Confirmada' : 'Pendiente',
      });
    if (this.fechaFiltro)
      chips.push({
        key: 'fecha',
        label: 'Fecha',
        value: this.fechaFiltro.split('-').reverse().join('/'),
      });
    if (this.receptorFiltro.trim())
      chips.push({ key: 'receptor', label: 'Registró', value: this.receptorFiltro.trim() });
    return chips;
  }

  quitarFiltro(clave: string): void {
    if (clave === 'numeroGuia') this.numeroGuia = '';
    if (clave === 'estado') this.estadoFiltro = '';
    if (clave === 'fecha') this.fechaFiltro = '';
    if (clave === 'receptor') this.receptorFiltro = '';
    clearTimeout(this.temporizador);
    this.listar(0);
  }

  resumenResultados(pagina: PaginaLlegadas): string {
    const total = pagina.totalElementos ?? 0;
    if (!total) return 'Sin resultados';
    const desde = pagina.pagina * pagina.tamano + 1;
    const hasta = Math.min(total, desde + pagina.items.length - 1);
    return `Mostrando ${desde}–${hasta} de ${total} ${total === 1 ? 'guía' : 'guías'}`;
  }

  // ---------- Detalle ----------

  /** Porcentaje de motos recibidas que ya tienen ficha. */
  avanceRegistro(detalle: DetalleLlegada): number {
    const recibidas = detalle.llegada.cantidadRecibida || 0;
    return recibidas ? Math.min(100, Math.round((detalle.cantidadFichas / recibidas) * 100)) : 0;
  }

  ampliarFoto(indice: number): void {
    this.fotoAmpliada.set(indice);
  }
  cerrarFotoAmpliada(): void {
    this.fotoAmpliada.set(null);
  }
  moverFoto(paso: number): void {
    const total = this.fotos().length;
    const actual = this.fotoAmpliada();
    if (actual === null || !total) return;
    this.fotoAmpliada.set((actual + paso + total) % total);
  }

  // ---------- Carga de fotos por arrastre ----------

  alArrastrar(evento: DragEvent, activo: boolean): void {
    evento.preventDefault();
    this.arrastrando.set(activo);
  }

  soltarImagenes(evento: DragEvent): void {
    evento.preventDefault();
    this.arrastrando.set(false);
    const archivos = Array.from(evento.dataTransfer?.files ?? []).filter((f) =>
      f.type.startsWith('image/'),
    );
    this.seleccionarImagenes({ target: { files: archivos, value: '' } } as unknown as Event);
  }

  diferenciaCantidades(): number {
    const d = this.form.cantidadDeclarada ?? 0,
      r = this.form.cantidadRecibida ?? 0;
    return d > 0 && r > 0 ? r - d : 0;
  }

  alCambiarFiltro(): void {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.listar(0), 250);
  }

  limpiarFiltros(): void {
    clearTimeout(this.temporizador);
    this.numeroGuia = '';
    this.fechaFiltro = '';
    this.receptorFiltro = '';
    this.estadoFiltro = '';
    this.listar(0);
  }

  listar(pagina: number): void {
    if (pagina < 0) return;
    // Una consulta explícita (página, pestaña, botón) reemplaza la búsqueda automática pendiente.
    clearTimeout(this.temporizador);
    this.listadoEnCurso?.unsubscribe();
    const consulta = ++this.consultaListado;
    this.searchError.set('');
    this.searchBusy.set(true);
    this.listadoEnCurso = this.api
      .listar({
        numeroGuia: this.numeroGuia.trim(),
        pagina,
        estado: this.estadoFiltro,
        ...(this.fechaFiltro ? { fecha: this.fechaFiltro } : {}),
        receptor: this.receptorFiltro.trim(),
      })
      .subscribe({
        next: (resultado) => {
          if (consulta !== this.consultaListado) return;
          this.paginaLlegadas.set(resultado);
          this.searchBusy.set(false);
        },
        error: (error) => {
          if (consulta !== this.consultaListado) return;
          this.searchError.set(this.message(error));
          this.searchBusy.set(false);
        },
      });
  }

  private message(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'No se pudo completar la operación.';
    if (error.status === 403) return 'Tu cuenta no tiene permiso para realizar esta acción.';
    if (error.status === 404) return 'No se encontró la llegada solicitada.';
    if (error.status === 409)
      return typeof error.error?.error === 'string'
        ? error.error.error
        : 'La guía ya existe o no se puede modificar.';
    if (error.status === 413) return 'Las fotos superan el tamaño permitido.';
    if (error.status === 400)
      return typeof error.error?.error === 'string'
        ? error.error.error
        : 'Revisa los datos ingresados.';
    return 'No se pudo conectar con el servidor. Inténtalo de nuevo.';
  }
}

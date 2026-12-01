import { OpcionBuscableComponent } from '../../../../shared/components/opcion-buscable/opcion-buscable.component';
import {
  ReferenciasMotocicletas,
  referenciasVacias,
} from '../../../../core/data/referencias-motocicletas.api';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { apiError } from '../../../../core/http/api-error';
import { AuthService } from '../../../../core/auth/auth.service';

import {
  LucideArrowRight,
  LucideCheck,
  LucideChevronLeft,
  LucideChevronRight,
  LucideFileText,
  LucideMinus,
  LucidePlus,
  LucideScanSearch,
  LucideSearch,
  LucideSparkles,
  LucideTriangleAlert,
  LucideWarehouse,
  LucideX,
  LucideZoomIn,
} from '@lucide/angular';
import { FichasApi } from '../../data/fichas.api';
import {
  Ficha,
  LlegadaOpcion,
  PaginaLlegadas,
  DetalleLlegada,
  OpcionMotocicleta,
  BorradorMoto,
  SugerenciaOcr,
  ResultadoOcr,
  FotoGuia,
  EstadoRegistro,
  Sede,
} from '../../models/fichas.model';

@Component({
  selector: 'app-fichas-page',
  imports: [
    OpcionBuscableComponent,
    FormsModule,
    DatePipe,
    RouterLink,
    LucideArrowRight,
    LucideCheck,
    LucideChevronLeft,
    LucideChevronRight,
    LucideFileText,
    LucideMinus,
    LucidePlus,
    LucideScanSearch,
    LucideSearch,
    LucideSparkles,
    LucideTriangleAlert,
    LucideWarehouse,
    LucideX,
    LucideZoomIn,
  ],
  templateUrl: './fichas.page.html',
  styleUrl: './fichas.page.css',
})
export class FichasPage implements OnInit, OnDestroy {
  private readonly api = inject(FichasApi);
  readonly auth = inject(AuthService);
  readonly Math = Math;
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly paginaLlegadas = signal<PaginaLlegadas | null>(null);
  readonly detalleLlegada = signal<DetalleLlegada | null>(null);
  readonly bloques = signal<BorradorMoto[]>([]);
  private versionRegistro: string | undefined;
  readonly registroTerminado = signal(false);
  readonly registroCargado = signal(false);
  readonly paginaBloques = signal(0);
  readonly borradoresBusy = signal(false);
  readonly finalizando = signal(false);
  readonly guiasBusy = signal(false);
  readonly ocrBusy = signal(false);
  readonly ocrMensaje = signal('');
  readonly llegadaSeleccionada = signal<LlegadaOpcion | null>(null);
  readonly fotosGuia = signal<FotoGuia[]>([]);
  readonly fotosCargando = signal(false);
  readonly fotosError = signal('');
  readonly paginaFoto = signal(0);
  readonly zoomFoto = signal(1);
  readonly opciones = signal<OpcionMotocicleta[]>([]);
  readonly marcas = signal<string[]>([]);
  readonly referencias = signal(referenciasVacias());
  readonly almacenes = signal<Sede[]>([]);
  almacenId = 0;
  readonly catalogoError = signal('');
  guiaBusqueda = '';
  private temporizadorGuia?: ReturnType<typeof setTimeout>;
  private consultaGuias = 0;
  private consultaFotos = 0;
  private arrastreFoto?: { x: number; y: number; izquierda: number; arriba: number };
  form = { llegadaId: null as number | null };

  ngOnInit(): void {
    if (this.auth.can('FICHAS_REGISTRAR'))
      this.api.sedes().subscribe({
        next: (sedes) =>
          this.almacenes.set(
            sedes.filter((sede) => sede.tipo === 'ALMACEN' && !sede.codigo?.startsWith('DEMO_')),
          ),
        error: (err) => this.error.set(apiError(err)),
      });
    if (this.auth.can('FICHAS_REGISTRAR') || this.auth.can('FICHAS_EDITAR')) this.cargarCatalogo();
    if (this.auth.can('FICHAS_REGISTRAR') && this.auth.can('INVENTARIO_CONSULTAR'))
      this.buscarLlegadas();
    this.route.queryParamMap.subscribe((params) => {
      const llegadaId = Number(params.get('llegadaId'));
      if (Number.isSafeInteger(llegadaId) && llegadaId > 0 && llegadaId !== this.form.llegadaId) {
        this.form.llegadaId = llegadaId;
        this.api.llegada(llegadaId).subscribe({
          next: (llegada) => this.seleccionarLlegada(llegada),
          error: (err) => this.error.set(apiError(err)),
        });
      }
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorGuia);
    this.limpiarFotos();
  }

  private limpiarFotos(): void {
    ++this.consultaFotos;
    this.fotosGuia().forEach((foto) => URL.revokeObjectURL(foto.url));
    this.fotosGuia.set([]);
    this.paginaFoto.set(0);
    this.zoomFoto.set(1);
    this.fotosCargando.set(false);
    this.fotosError.set('');
  }

  private cargarFotos(llegadaId: number): void {
    const consulta = this.consultaFotos;
    this.fotosCargando.set(true);
    this.api.fotos(llegadaId).subscribe({
      next: (imagenes) => {
        if (consulta !== this.consultaFotos) return;
        if (!imagenes.length) {
          this.fotosCargando.set(false);
          return;
        }
        let pendientes = imagenes.length;
        for (const imagen of imagenes) {
          this.api.foto(llegadaId, imagen.id).subscribe({
            next: (blob) => {
              if (consulta === this.consultaFotos)
                this.fotosGuia.update((actual) =>
                  [...actual, { ...imagen, url: URL.createObjectURL(blob) }].sort(
                    (a, b) => a.orden - b.orden,
                  ),
                );
              if (--pendientes === 0 && consulta === this.consultaFotos)
                this.fotosCargando.set(false);
            },
            error: () => {
              if (consulta === this.consultaFotos)
                this.fotosError.set('No se pudo cargar una foto de la guía.');
              if (--pendientes === 0 && consulta === this.consultaFotos)
                this.fotosCargando.set(false);
            },
          });
        }
      },
      error: (err) => {
        if (consulta === this.consultaFotos) {
          this.fotosError.set(apiError(err));
          this.fotosCargando.set(false);
        }
      },
    });
  }

  cambiarPaginaFoto(direccion: number): void {
    this.paginaFoto.set(
      Math.max(0, Math.min(this.fotosGuia().length - 1, this.paginaFoto() + direccion)),
    );
    this.zoomFoto.set(1);
  }

  cambiarZoom(direccion: number): void {
    this.zoomFoto.set(
      Math.max(1, Math.min(3, Math.round((this.zoomFoto() + direccion * 0.25) * 100) / 100)),
    );
  }
  iniciarArrastreFoto(evento: PointerEvent): void {
    if (evento.pointerType === 'touch') return;
    const visor = evento.currentTarget as HTMLElement;
    this.arrastreFoto = {
      x: evento.clientX,
      y: evento.clientY,
      izquierda: visor.scrollLeft,
      arriba: visor.scrollTop,
    };
    visor.setPointerCapture(evento.pointerId);
  }
  moverFoto(evento: PointerEvent): void {
    if (!this.arrastreFoto) return;
    const visor = evento.currentTarget as HTMLElement;
    visor.scrollLeft = this.arrastreFoto.izquierda - (evento.clientX - this.arrastreFoto.x);
    visor.scrollTop = this.arrastreFoto.arriba - (evento.clientY - this.arrastreFoto.y);
  }
  terminarArrastreFoto(): void {
    this.arrastreFoto = undefined;
  }

  bloquesPagina(): { bloque: BorradorMoto; indice: number }[] {
    return this.bloques()
      .map((bloque, indice) => ({ bloque, indice }))
      .slice(this.paginaBloques() * 5, (this.paginaBloques() + 1) * 5);
  }
  totalPaginasBloques(): number {
    return Math.max(1, Math.ceil(this.bloques().length / 5));
  }
  cambiarPaginaBloques(pagina: number): void {
    this.paginaBloques.set(Math.max(0, Math.min(this.totalPaginasBloques() - 1, pagina)));
  }
  borradoresCompletos(): boolean {
    return (
      !!this.detalleLlegada() &&
      this.registroCargado() &&
      !this.registroTerminado() &&
      !this.borradoresBusy() &&
      this.bloques().every((bloque) => bloque.guardada)
    );
  }

  cargarCatalogo(): void {
    this.api.referencias().subscribe({
      next: (r) => {
        this.referencias.set(r);
        this.marcas.set(r.marcas);
      },
      error: (e) => this.catalogoError.set(apiError(e)),
    });
    this.api.combinaciones().subscribe({
      next: (opciones) => {
        this.opciones.set(opciones);
      },
      error: (err) => this.catalogoError.set(apiError(err)),
    });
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

  alCambiarGuia(): void {
    clearTimeout(this.temporizadorGuia);
    this.limpiarFotos();
    this.llegadaSeleccionada.set(null);
    this.detalleLlegada.set(null);
    this.form.llegadaId = null;
    this.bloques.set([]);
    this.versionRegistro = undefined;
    this.registroTerminado.set(false);
    this.registroCargado.set(false);
    this.paginaBloques.set(0);
    this.ocrBusy.set(false);
    this.ocrMensaje.set('');
    this.temporizadorGuia = setTimeout(() => this.buscarLlegadas(), 300);
  }

  buscarLlegadas(pagina = 0): void {
    clearTimeout(this.temporizadorGuia);
    const consulta = ++this.consultaGuias;
    this.guiasBusy.set(true);
    this.api.pendientes(this.guiaBusqueda.trim(), pagina).subscribe({
      next: (resultado) => {
        if (consulta !== this.consultaGuias) return;
        this.paginaLlegadas.set(resultado);
        this.guiasBusy.set(false);
      },
      error: (err) => {
        if (consulta !== this.consultaGuias) return;
        this.error.set(apiError(err));
        this.guiasBusy.set(false);
      },
    });
  }

  seleccionarLlegada(llegada: LlegadaOpcion): void {
    this.limpiarFotos();
    this.almacenId = 0;
    this.form.llegadaId = llegada.id;
    this.llegadaSeleccionada.set(llegada);
    this.cargarFotos(llegada.id);
    this.guiaBusqueda = llegada.numeroGuia;
    this.detalleLlegada.set(null);
    this.bloques.set([]);
    this.versionRegistro = undefined;
    this.registroTerminado.set(false);
    this.registroCargado.set(false);
    this.paginaBloques.set(0);
    this.borradoresBusy.set(true);
    this.ocrMensaje.set('');
    this.ocrBusy.set(false);
    this.error.set('');
    this.api.detalle(llegada.id).subscribe({
      next: (detalle) => {
        if (this.form.llegadaId !== llegada.id) return;
        this.detalleLlegada.set(detalle);
        const pendientes = Math.max(0, detalle.llegada.cantidadRecibida - detalle.cantidadFichas);
        this.api.registro(llegada.id).subscribe({
          next: (estado) => {
            if (this.form.llegadaId !== llegada.id) return;
            this.versionRegistro = estado.version;
            this.registroTerminado.set(estado.terminado);
            this.registroCargado.set(true);
            const borradores = new Map(estado.borradores.map((b) => [b.posicion, b]));
            this.bloques.set(
              estado.terminado
                ? []
                : Array.from({ length: pendientes }, (_, i) => {
                    const guardado = borradores.get(i + 1);
                    return guardado
                      ? { ...this.nuevoBloque(), ...guardado, guardada: true }
                      : this.nuevoBloque();
                  }),
            );
            this.borradoresBusy.set(false);
          },
          error: (err) => {
            this.error.set(apiError(err));
            this.borradoresBusy.set(false);
          },
        });
      },
      error: (err) => {
        this.error.set(apiError(err));
        this.borradoresBusy.set(false);
      },
    });
  }

  private nuevoBloque(): BorradorMoto {
    return {
      marca: '',
      modelo: '',
      color: '',
      chasisCompleto: '',
      numeroMotor: '',
      dua: '',
      itemDua: '',
      guardada: false,
      error: '',
      fieldErrors: {},
    };
  }

  pendientesEnPantalla(): number {
    return this.bloques().filter((bloque) => !bloque.guardada).length;
  }

  finalizarRegistro(): void {
    const llegada = this.llegadaSeleccionada();
    if (!llegada || !this.borradoresCompletos() || this.finalizando()) return;
    if (!this.almacenId) {
      this.error.set('Selecciona el almacén que recibió la guía.');
      return;
    }
    this.finalizando.set(true);
    this.error.set('');
    this.api.finalizar(llegada.id, this.almacenId).subscribe({
      next: (estado) => {
        this.finalizando.set(false);
        this.registroTerminado.set(estado.terminado);
        this.bloques.set([]);
        this.paginaBloques.set(0);
        this.api.detalle(llegada.id).subscribe({
          next: (detalle) => {
            if (this.llegadaSeleccionada()?.id === llegada.id) this.detalleLlegada.set(detalle);
          },
          error: (err) => this.error.set(apiError(err)),
        });
      },
      error: (err) => {
        this.error.set(apiError(err));
        this.finalizando.set(false);
      },
    });
  }

  autocompletar(): void {
    const llegada = this.llegadaSeleccionada();
    if (!llegada || this.ocrBusy()) return;
    this.ocrBusy.set(true);
    this.ocrMensaje.set('');
    this.api.sugerenciasOcr(llegada.id).subscribe({
      next: (resultado) => {
        if (this.llegadaSeleccionada()?.id !== llegada.id) return;
        const existentes = new Set(
          (this.detalleLlegada()?.fichas ?? []).map((ficha) =>
            ficha.chasisCompleto.trim().toUpperCase(),
          ),
        );
        const sugerencias = resultado.sugerencias.filter(
          (sugerencia) => !existentes.has(sugerencia.chasisCompleto.trim().toUpperCase()),
        );
        let indice = 0;
        const usadas = new Set<string>();
        this.bloques.update((actual) =>
          actual.map((bloque) => {
            if (bloque.guardada) return bloque;
            const sugerencia = bloque.chasisCompleto.trim()
              ? sugerencias.find(
                  (item) =>
                    item.chasisCompleto.toUpperCase() ===
                    bloque.chasisCompleto.trim().toUpperCase(),
                )
              : sugerencias.find(
                  (item) =>
                    !usadas.has(item.chasisCompleto.toUpperCase()) &&
                    !actual.some(
                      (otro) =>
                        otro !== bloque &&
                        otro.chasisCompleto.trim().toUpperCase() ===
                          item.chasisCompleto.toUpperCase(),
                    ),
                );
            if (!sugerencia) return bloque;
            usadas.add(sugerencia.chasisCompleto.toUpperCase());
            indice++;
            const marca = this.coincidencia(this.marcas(), sugerencia.marca);
            const modelo = this.coincidencia(this.referencias().modelos, sugerencia.modelo);
            const color = this.coincidencia(this.referencias().colores, sugerencia.color);
            return {
              ...bloque,
              marca: bloque.marca || marca,
              modelo: bloque.modelo || modelo,
              color: bloque.color || color,
              chasisCompleto: bloque.chasisCompleto || sugerencia.chasisCompleto,
              numeroMotor: bloque.numeroMotor || sugerencia.numeroMotor,
              dua: bloque.dua || sugerencia.dua,
              itemDua: bloque.itemDua || sugerencia.itemDua,
              sugerida: true,
            };
          }),
        );
        this.ocrMensaje.set(
          indice
            ? `Se propusieron datos para ${indice} moto${indice === 1 ? '' : 's'} desde ${resultado.fotosAnalizadas} foto${resultado.fotosAnalizadas === 1 ? '' : 's'}. Revisa todos los caracteres antes de guardar.`
            : 'No se pudieron reconocer chasis en las fotos. Completa los bloques manualmente.',
        );
        this.ocrBusy.set(false);
      },
      error: (err) => {
        this.ocrMensaje.set(apiError(err));
        this.ocrBusy.set(false);
      },
    });
  }

  private coincidencia(opciones: string[], texto: string): string {
    const normalizar = (valor: string) =>
      valor
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
    const lectura = normalizar(texto || '');
    return (
      [...opciones]
        .sort((a, b) => b.length - a.length)
        .find((opcion) => lectura.includes(normalizar(opcion))) ?? ''
    );
  }

  guardarBloque(indice: number): void {
    const bloque = this.bloques()[indice];
    const llegadaId = this.form.llegadaId;
    if (!bloque || this.registroTerminado() || this.busy() || !llegadaId) return;
    this.error.set('');
    const mensajes: Record<string, string> = {
      marca: 'Ingresa la marca.',
      modelo: 'Ingresa el modelo.',
      color: 'Ingresa el color.',
      chasisCompleto: 'Ingresa el chasis completo.',
      numeroMotor: 'Ingresa el número de motor.',
      dua: 'Ingresa la DUA.',
      itemDua: 'Ingresa el ítem de DUA.',
    };
    const errores: Record<string, string> = {};
    for (const [campo, mensaje] of Object.entries(mensajes)) {
      if (!String(bloque[campo as keyof BorradorMoto] ?? '').trim()) errores[campo] = mensaje;
    }
    if (Object.keys(errores).length) {
      this.actualizarBloque(indice, {
        fieldErrors: errores,
        error: 'Completa los campos de esta motocicleta.',
      });
      return;
    }
    this.actualizarBloque(indice, { fieldErrors: {}, error: '', existingId: undefined });
    this.busy.set(true);
    const datos = {
      posicion: indice + 1,
      marca: bloque.marca,
      modelo: bloque.modelo,
      color: bloque.color,
      chasisCompleto: bloque.chasisCompleto,
      numeroMotor: bloque.numeroMotor,
      dua: bloque.dua,
      itemDua: bloque.itemDua,
    };
    this.api.guardarBorrador(llegadaId, indice + 1, datos, this.versionRegistro).subscribe({
      next: (estado) => {
        if (this.form.llegadaId === llegadaId) this.versionRegistro = estado.version;
        this.busy.set(false);
        this.actualizarBloque(indice, { guardada: true, error: '', fieldErrors: {} });
      },
      error: (err) => {
        if (err instanceof HttpErrorResponse && err.status === 409) {
          const body = err.error as { fichaExistenteId?: number } | null;
          this.actualizarBloque(indice, {
            existingId: body?.fichaExistenteId,
            error: 'El chasis completo ya está registrado.',
          });
        } else if (err instanceof HttpErrorResponse && err.status === 400) {
          const body = err.error as { errores?: Record<string, string> } | null;
          this.actualizarBloque(indice, {
            fieldErrors: body?.errores ?? {},
            error:
              body?.errores && Object.keys(body.errores).length
                ? 'Corrige los campos marcados.'
                : apiError(err),
          });
        } else this.actualizarBloque(indice, { error: apiError(err) });
        this.busy.set(false);
      },
    });
  }

  private actualizarBloque(indice: number, cambios: Partial<BorradorMoto>): void {
    this.bloques.update((actual) =>
      actual.map((bloque, posicion) => (posicion === indice ? { ...bloque, ...cambios } : bloque)),
    );
  }

  /** Vuelve a la lista de guías para elegir otra. */
  cambiarGuia(): void {
    this.limpiarFotos();
    this.llegadaSeleccionada.set(null);
    this.detalleLlegada.set(null);
    this.form.llegadaId = null;
    this.bloques.set([]);
    this.versionRegistro = undefined;
    this.registroTerminado.set(false);
    this.registroCargado.set(false);
    this.ocrMensaje.set('');
    this.guiaBusqueda = '';
    this.buscarLlegadas();
  }

  guardadas(): number {
    return this.bloques().filter((b) => b.guardada).length;
  }
  avance(): number {
    const total = this.bloques().length;
    return total ? Math.round((this.guardadas() / total) * 100) : 0;
  }
}

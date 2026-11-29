import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, interval } from 'rxjs';
import {
  LucideCheck, LucideChevronLeft, LucideChevronRight, LucideClipboardList, LucideInbox, LucideInfo, LucideSearch, LucideUser
} from '@lucide/angular';
import { apiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import {
  ESTADOS_SOLICITUD, EventoVenta, PREPARACION, PaginaVentas, SolicitudVenta, TAMANO_PAGINA, VentasApi, esActiva,
  nombreEstadoSolicitud, nombrePreparacion, paginasVisibles, tonoEstadoSolicitud
} from '../../core/ventas';
import { FilterBarComponent, FilterChip } from '../../shared/filter-bar/filter-bar.component';
import { ModalComponent } from '../../shared/modal/modal.component';

type Vista = 'mis' | 'equipo';
type Accion = 'CANCELAR' | 'ATENDER' | 'RECHAZAR' | 'ACEPTAR_CANCELACION' | 'CONTINUAR' | 'PREPARACION' | 'VENTA';

const ACCIONES: Record<Accion, { nombre: string; ayuda: string; peligro?: boolean }> = {
  CANCELAR: { nombre: 'Cancelar solicitud', ayuda: 'Si ya está en atención, se pide la cancelación al equipo.', peligro: true },
  ATENDER: { nombre: 'Atender', ayuda: 'La solicitud pasa a "En atención" y quedas como responsable.' },
  RECHAZAR: { nombre: 'Rechazar', ayuda: 'El vendedor verá el motivo del rechazo.', peligro: true },
  ACEPTAR_CANCELACION: { nombre: 'Aceptar cancelación', ayuda: 'La solicitud queda cancelada.' },
  CONTINUAR: { nombre: 'Continuar atención', ayuda: 'Se rechaza el pedido de cancelación y la atención sigue.' },
  PREPARACION: { nombre: 'Registrar preparación', ayuda: 'Indica la etapa en que está la moto.' },
  VENTA: { nombre: 'Registrar venta', ayuda: 'Pago y comprobante son externos. Las demás solicitudes de esta moto se rechazarán.' }
};

/** Ventas → Solicitudes de venta: las propias y la bandeja del equipo (según sus tiendas o sedes). */
@Component({
  selector: 'app-solicitudes-venta-page',
  imports: [DatePipe, FormsModule, RouterLink, FilterBarComponent, ModalComponent, LucideCheck, LucideChevronLeft,
    LucideChevronRight, LucideClipboardList, LucideInbox, LucideInfo, LucideSearch, LucideUser],
  templateUrl: './solicitudes.page.html',
  styleUrl: './ventas.css'
})
export class SolicitudesVentaPage {
  private readonly api = inject(VentasApi);
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  readonly auth = inject(AuthService);

  readonly icono = LucideClipboardList;
  readonly estados = Object.entries(ESTADOS_SOLICITUD).map(([valor, e]) => ({ valor, nombre: e.nombre }));
  readonly preparacion = PREPARACION;
  readonly acciones = ACCIONES;
  readonly nombreEstado = nombreEstadoSolicitud;
  readonly tonoEstado = tonoEstadoSolicitud;
  readonly nombrePreparacion = nombrePreparacion;
  readonly paginasVisibles = paginasVisibles;

  readonly puedeSolicitar = this.auth.can('VENTA_SOLICITAR');
  readonly puedeEquipo = this.auth.can('VENTA_ATENDER') || this.auth.can('PREPARACION_ACTUALIZAR');

  readonly vista = signal<Vista>('mis');
  readonly estado = signal('');
  readonly resultado = signal<PaginaVentas<SolicitudVenta> | null>(null);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');

  // Detalle
  readonly detalle = signal<SolicitudVenta | null>(null);
  readonly eventos = signal<EventoVenta[]>([]);
  readonly accion = signal<Accion | null>(null);
  readonly guardando = signal(false);
  readonly errorModal = signal('');
  readonly tiendas = signal<{ id: number; nombre: string }[]>([]);
  motivo = '';
  etapa = 'EN_ESPERA';
  venta = { tiendaId: null as number | null, referenciaPago: '', comprobante: '', importe: null as number | null };

  readonly totalPaginas = computed(() => Math.ceil((this.resultado()?.totalElementos ?? 0) / TAMANO_PAGINA));
  readonly chips = computed<FilterChip[]>(() => this.estado() ? [{ key: 'estado', label: 'Estado', value: nombreEstadoSolicitud(this.estado()) }] : []);
  readonly resumen = computed(() => {
    const total = this.resultado()?.totalElementos;
    return total === undefined ? '' : `${total} ${total === 1 ? 'solicitud' : 'solicitudes'}`;
  });

  constructor() {
    const route = inject(ActivatedRoute);
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(p => {
      const pedida = p.get('vista') === 'equipo' ? 'equipo' : 'mis';
      this.vista.set(pedida === 'equipo' && this.puedeEquipo ? 'equipo' : this.puedeSolicitar ? 'mis' : 'equipo');
      this.cargar(0);
    });
    // La bandeja se actualiza sola mientras no haya un detalle abierto.
    interval(15000).pipe(takeUntilDestroyed()).subscribe(() => { if (!this.detalle()) this.cargar(this.resultado()?.pagina ?? 0, true); });
    if (this.auth.can('VENTAS_REGISTRAR') && this.auth.access()?.rolCodigo === 'ADMIN')
      this.http.get<{ id: number; nombre: string; tipo: string }[]>('/api/v1/ubicaciones').pipe(takeUntilDestroyed())
        .subscribe({ next: u => this.tiendas.set(u.filter(x => x.tipo === 'TIENDA')), error: () => {} });
  }

  cargar(pagina: number, silencioso = false): void {
    if (!silencioso) { this.cargando.set(true); this.error.set(''); }
    this.api.listar(this.vista(), this.estado(), pagina).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: r => { this.resultado.set(r); this.cargando.set(false); },
      error: e => { this.cargando.set(false); if (!silencioso) this.error.set(apiError(e)); }
    });
  }

  elegirEstado(valor: string): void { this.estado.set(valor); this.cargar(0); }

  // ---------- Detalle ----------

  abrir(s: SolicitudVenta): void {
    this.detalle.set(s); this.eventos.set([]); this.accion.set(null); this.errorModal.set('');
    // Facturación (quien atiende) deja registrada la lectura; si estaba pendiente pasa a "En atención".
    const marcaLectura = this.auth.can('VENTA_ATENDER') && !s.vistaEn && esActiva(s.estado);
    const peticion = marcaLectura ? this.api.vista(s.id) : this.api.detalle(s.id);
    peticion.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: d => {
        if (this.detalle()?.id !== s.id) return;
        this.detalle.set(d);
        this.api.historial(s.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({ next: e => this.eventos.set(e), error: () => {} });
        if (marcaLectura) this.cargar(this.resultado()?.pagina ?? 0, true);
      },
      error: e => this.errorModal.set(apiError(e))
    });
  }

  /** Facturación o Administración pueden pedir el ensamblaje de una moto en caja sin pedido activo. */
  puedeEnsamblaje(s: SolicitudVenta): boolean {
    return this.auth.can('VENTA_ATENDER') && ['ADMIN', 'FACTURACION'].includes(this.auth.access()?.rolCodigo ?? '')
      && s.moto.preparacion === 'EN_CAJA' && !s.moto.armadoPendiente && esActiva(s.estado);
  }

  cerrar(): void { if (!this.guardando()) { this.detalle.set(null); this.accion.set(null); } }

  esMia(s: SolicitudVenta): boolean { return s.solicitante === this.auth.access()?.nombreUsuario; }

  /** Acciones que esta cuenta puede hacer sobre la solicitud, según su estado y sus permisos (el backend vuelve a validar). */
  disponibles(s: SolicitudVenta): Accion[] {
    const lista: Accion[] = [];
    if (this.esMia(s) && (s.estado === 'PENDIENTE' || s.estado === 'EN_ATENCION')) lista.push('CANCELAR');
    if (this.auth.can('VENTA_ATENDER')) {
      if (s.estado === 'PENDIENTE') lista.push('ATENDER', 'RECHAZAR');
      if (s.estado === 'EN_ATENCION') lista.push('RECHAZAR');
      if (s.estado === 'CANCELACION_SOLICITADA') lista.push('ACEPTAR_CANCELACION', 'CONTINUAR');
    }
    if (s.estado === 'EN_ATENCION' && this.auth.can('PREPARACION_ACTUALIZAR')) lista.push('PREPARACION');
    if (s.estado === 'EN_ATENCION' && this.auth.can('VENTA_ATENDER') && this.auth.can('VENTAS_REGISTRAR')) lista.push('VENTA');
    return lista;
  }

  elegirAccion(a: Accion): void {
    this.accion.set(a); this.errorModal.set(''); this.motivo = ''; this.etapa = 'EN_ESPERA';
    this.venta = { tiendaId: null, referenciaPago: '', comprobante: '', importe: null };
  }

  confirmar(): void {
    const s = this.detalle(), a = this.accion();
    if (!s || !a || this.guardando()) return;
    const motivo = this.motivo.trim();
    let peticion: Observable<SolicitudVenta>;
    if (a === 'VENTA') {
      const v = this.venta;
      if (!v.referenciaPago.trim() || !v.comprobante.trim() || !v.importe || v.importe <= 0) {
        this.errorModal.set('Completa la referencia de pago, el comprobante y un importe mayor a cero.'); return;
      }
      peticion = this.api.vender(s.id, { tiendaId: v.tiendaId, referenciaPago: v.referenciaPago.trim(), comprobante: v.comprobante.trim(), importe: v.importe });
    } else {
      if (!motivo) { this.errorModal.set('Escribe el motivo antes de confirmar.'); return; }
      peticion = a === 'CANCELAR' ? this.api.cancelar(s.id, motivo)
        : a === 'PREPARACION' ? this.api.preparar(s.id, this.etapa, motivo)
        : this.api.atender(s.id, a, motivo);
    }
    this.guardando.set(true); this.errorModal.set('');
    peticion.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: actualizada => {
        this.guardando.set(false);
        this.aviso.set(`Solicitud #${actualizada.id}: ${nombreEstadoSolicitud(actualizada.estado).toLowerCase()}.`);
        this.abrir(actualizada);
        this.cargar(this.resultado()?.pagina ?? 0, true);
      },
      error: e => { this.guardando.set(false); this.errorModal.set(apiError(e)); }
    });
  }

  activa(s: SolicitudVenta): boolean { return esActiva(s.estado); }

  /** Un evento es un cambio de estado de la solicitud o una etapa de preparación de la moto. */
  nombreEvento(codigo: string): string {
    if (codigo === 'VISTA') return 'Vista por Facturación';
    return codigo in ESTADOS_SOLICITUD ? nombreEstadoSolicitud(codigo) : nombrePreparacion(codigo);
  }
}

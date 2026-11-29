import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';

import { LucideArrowRight } from '@lucide/angular';
interface Linea { id: number; marca: string; modelo: string; color: string; cantidad: number }
interface Solicitud { id: number; estado: string; lineas: Linea[]; solicitante: string }
interface Evento { id: number; estado: string; fecha: string; registrador: string; motivo: string | null }
interface Unidad { asociacionId: number; chasis: string }
interface Candidata { motocicletaId: number; chasis: string; modelo: string; color: string }
interface Envio { motocicletaId: number; chasis: string; origen: string; destino: string;
  estado: string; despachadoEn: string; recibidoEn: string | null }
interface MotivoDialogo { accion: 'RECHAZAR' | 'ANULAR' | 'RETIRAR'; linea?: number; asociacion?: number }

@Component({
  selector: 'app-seguimiento', imports: [FormsModule, LucideArrowRight],
  template: `
    <header class="page-heading"><span class="eyebrow">OPERACIÓN DE ALMACÉN</span><h1>Preparación de solicitudes</h1>
    <p>Selecciona una solicitud, asigna las motos y confirma la preparación. Almacén registra la salida y la tienda confirma la recepción física.</p></header>
    <section class="panel"><div class="panel-heading"><span class="eyebrow">PASO 1</span><h2>Elegir solicitud</h2></div><label>Solicitud <select [(ngModel)]="solicitudId"><option [ngValue]="0">Selecciona una solicitud</option>
      @for (item of solicitudes(); track item.id) { <option [ngValue]="item.id">{{item.solicitante}} · {{item.estado}} · {{item.lineas[0]?.marca}} {{item.lineas[0]?.modelo}}</option> }
      </select></label>
      <button type="button" (click)="consultar()" [disabled]="solicitudId < 1 || ocupado()">Ver seguimiento</button>
      @if (hayMas()) { <button type="button" (click)="cargarSolicitudes()" [disabled]="ocupado()">Cargar más solicitudes</button> }
    </section>
    @if (solicitud(); as s) {
      <section class="panel"><div class="panel-heading"><span class="eyebrow">PASO 2 · SEGUIMIENTO</span><h2>Solicitud <span class="badge">{{s.estado}}</span></h2><p>Solicitada por {{s.solicitante}}</p></div>
        @if (access.can('SOLICITUDES_AVANZAR')) {
          @if (s.estado === 'PENDIENTE') { <button type="button" (click)="avanzar('EN_PREPARACION')">Iniciar preparación</button> }
          @if (s.estado === 'EN_PREPARACION') { <button type="button" (click)="avanzar('ATENDIDA')">Confirmar preparación</button> }
          @if (s.estado === 'PENDIENTE' || s.estado === 'EN_PREPARACION') {
            <button type="button" (click)="abrirMotivo('RECHAZAR')">Rechazar</button>
          }
        }
        @if (access.can('SOLICITUDES_ANULAR') && s.estado === 'PENDIENTE') {
          <button type="button" (click)="anular()">Anular solicitud</button>
        }
        <h3>Historial de cambios</h3>
        @for (evento of eventos(); track evento.id) {
          <p>{{evento.estado}} · {{evento.fecha}} · {{evento.registrador}} {{evento.motivo || ''}}</p>
        }
      </section>
      @if (s.estado === 'ATENDIDA' || envios().length) {
        <section class="panel"><div class="panel-heading"><span class="eyebrow">ENTREGA FÍSICA</span><h2>Salida y recepción</h2>
          <p>La ubicación confirmada cambia únicamente cuando la tienda confirma que recibió las motos.</p></div>
          @if (access.can('TRASLADOS_REGISTRAR') && s.estado === 'ATENDIDA' && !envios().length) {
            <button type="button" (click)="despachar()" [disabled]="ocupado()">Registrar salida de almacén</button>
          }
          @if (!envios().length) { <p>La preparación está confirmada; aún no se registra la salida física.</p> }
          @for (envio of envios(); track envio.motocicletaId) {
            <p><strong>{{envio.chasis}}</strong> · {{envio.origen}} <svg lucideArrowRight [size]="14" class="i-inline"></svg> {{envio.destino}} · {{envio.estado === 'EN_TRANSITO' ? 'En tránsito' : 'Recibida en tienda' }}
              @if (access.can('RECEPCIONES_CONFIRMAR') && envio.estado === 'EN_TRANSITO' &&
                (s.solicitante.toLowerCase() === access.username().toLowerCase() || access.access()?.rolCodigo === 'ADMIN')) {
                <button type="button" (click)="recibir(envio.motocicletaId)" [disabled]="ocupado()">Confirmar recepción</button>
              }</p>
          }
        </section>
      }
      @if (access.can('UNIDADES_ASIGNAR')) {
        <section class="panel"><div class="panel-heading"><span class="eyebrow">PASO 3 · ASIGNACIÓN</span><h2>Unidades solicitadas</h2><p>Asigna un chasis disponible por cada unidad pedida antes de confirmar.</p></div>
          @for (linea of s.lineas; track linea.id) {
            <article><h3>{{linea.marca}} {{linea.modelo}} · {{linea.color}} · {{linea.cantidad}}</h3>
              <button type="button" (click)="verUnidades(linea.id)">Ver asignadas</button>
              @for (unidad of unidades()[linea.id]; track unidad.asociacionId) {
                <p>{{unidad.chasis}}
                  @if (s.estado === 'EN_PREPARACION') {
                    <button type="button" (click)="retirar(linea.id,unidad.asociacionId)">Retirar</button>
                  }
                </p>
              }
              @if (s.estado === 'EN_PREPARACION') {
                <label>Buscar chasis <input [(ngModel)]="chasis"></label>
                <button type="button" (click)="buscar()">Buscar libres</button>
                @for (moto of candidatas(); track moto.motocicletaId) {
                  <button type="button" (click)="asignar(linea.id,moto.motocicletaId)">Asignar {{moto.chasis}} · {{moto.modelo}} · {{moto.color}}</button>
                }
              }
            </article>
          }
        </section>
      }
    }
    @if (error()) { <p role="alert">{{error()}}</p> }
    @if (mensaje()) { <p role="status">{{mensaje()}}</p> }
    @if (dialogo(); as actual) {
      <div class="dialog-backdrop" (click)="cerrarMotivo()">
        <section class="dialog-panel" role="dialog" aria-modal="true" aria-labelledby="titulo-motivo" (click)="$event.stopPropagation()">
          <span class="eyebrow">CONFIRMACIÓN</span>
          <h2 id="titulo-motivo">{{actual.accion === 'ANULAR' ? 'Anular solicitud' : actual.accion === 'RECHAZAR' ? 'Rechazar solicitud' : 'Retirar motocicleta'}}</h2>
          <p>Explica el motivo para conservarlo en el historial.</p>
          <label for="motivo-operacion">Motivo
            <textarea id="motivo-operacion" [(ngModel)]="motivo" maxlength="1000" rows="4" autofocus></textarea>
          </label>
          @if (motivoError()) { <p role="alert">{{motivoError()}}</p> }
          <div class="dialog-actions">
            <button type="button" class="secondary" (click)="cerrarMotivo()" [disabled]="ocupado()">Cancelar</button>
            <button type="button" (click)="confirmarMotivo()" [disabled]="ocupado() || !motivo.trim()">Confirmar</button>
          </div>
        </section>
      </div>
    }
  `,
  styles: [`:host{display:block;max-width:1120px;margin:auto;color:var(--im-navy-900)}.page-heading{margin:8px 0 26px}.eyebrow{font-size:11px;font-weight:800;letter-spacing:.14em;color:var(--im-navy-700)}h1{font-size:clamp(28px,calc(3vw / var(--im-zoom)),38px);margin:8px 0}h2{font-size:21px;margin:5px 0}h3{font-size:16px;margin:20px 0 10px}p{color:var(--im-text-muted);line-height:1.55}.page-heading p{max-width:760px;margin:0}.panel{background:var(--im-card);border:1px solid var(--im-border);border-radius:16px;padding:26px;margin:20px 0;box-shadow:0 10px 30px #1836560a}.panel-heading{padding-bottom:14px;margin-bottom:18px;border-bottom:1px solid var(--im-navy-100)}.panel-heading p{margin:4px 0 0}.badge{display:inline-block;vertical-align:middle;padding:6px 10px;border-radius:999px;background:var(--im-info-bg);color:var(--im-navy-700);font-size:11px;font-weight:800}article{border:1px solid var(--im-navy-100);background:var(--im-surface-soft);border-radius:12px;padding:16px;margin:14px 0}article h3{margin:0 0 12px}article p{padding:8px 12px;background:var(--im-card);border-radius:8px}label{display:grid;gap:7px;margin:10px 0 16px;font-size:13px;font-weight:700;max-width:720px}input,select,textarea{box-sizing:border-box;width:100%;padding:12px;border:1px solid var(--im-border-strong);border-radius:9px;background:var(--im-card);color:var(--im-navy-900);font:inherit}input:focus,select:focus,textarea:focus{outline:2px solid var(--im-navy-300);outline-offset:1px}button{border:0;border-radius:9px;background:var(--im-fill-primary);color:var(--im-on-fill);font:inherit;font-weight:700;padding:11px 15px;cursor:pointer;margin:4px 8px 4px 0}button:hover:not(:disabled){background:var(--im-fill-primary-hover)}button:disabled{opacity:.55;cursor:not-allowed}[role=alert],[role=status]{padding:12px 16px;border-radius:9px}[role=alert]{color:var(--im-danger);background:var(--im-danger-bg)}[role=status]{color:var(--im-success);background:var(--im-success-bg)}.dialog-backdrop{position:fixed;inset:0;background:#07182dc9;display:grid;place-items:center;padding:20px;z-index:1000}.dialog-panel{width:min(100%,560px);max-height:calc(calc(100vh / var(--im-zoom)) - 40px);overflow:auto;background:var(--im-card);border-radius:18px;padding:28px;box-shadow:0 24px 70px #07182d66}.dialog-panel h2{margin:8px 0}.dialog-panel label{max-width:none}.dialog-panel textarea{resize:vertical}.dialog-actions{display:flex;justify-content:flex-end;gap:8px}.dialog-actions button{margin:0}.dialog-actions .secondary{background:var(--im-navy-100);color:var(--im-navy-700)}@media(max-width:560px){.panel{padding:18px}button{width:100%;margin:5px 0}.dialog-panel{padding:20px}.dialog-actions{flex-direction:column-reverse}}`]
})
export class SeguimientoPage {
  private readonly http = inject(HttpClient);
  readonly access = inject(AuthService);
  readonly solicitud = signal<Solicitud | null>(null);
  readonly solicitudes = signal<Solicitud[]>([]);
  readonly hayMas = signal(true);
  readonly eventos = signal<Evento[]>([]);
  readonly unidades = signal<Record<number,Unidad[]>>({});
  readonly candidatas = signal<Candidata[]>([]);
  readonly envios = signal<Envio[]>([]);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly ocupado = signal(false);
  readonly dialogo = signal<MotivoDialogo | null>(null);
  readonly motivoError = signal('');
  motivo = '';
  solicitudId = 0;
  chasis = '';
  private paginaSolicitudes = 0;

  constructor() { this.cargarSolicitudes(); }

  cargarSolicitudes(): void {
    this.ocupado.set(true);
    this.http.get<Solicitud[]>('/api/v1/solicitudes', {params:{pagina:this.paginaSolicitudes,tamano:20}}).subscribe({
      next: lista => { this.solicitudes.update(actual => [...actual, ...lista]);
        this.paginaSolicitudes++; this.hayMas.set(lista.length === 20); this.ocupado.set(false); },
      error: err => { this.error.set(apiError(err)); this.ocupado.set(false); }
    });
  }

  consultar(): void {
    this.ocupado.set(true); this.error.set(''); this.solicitud.set(null); this.envios.set([]);
    this.http.get<Solicitud>(`/api/v1/solicitudes/${this.solicitudId}`).subscribe({
      next: s => { this.solicitud.set(s); this.ocupado.set(false); this.historial(); this.cargarEnvios(); },
      error: err => { this.error.set(apiError(err)); this.ocupado.set(false); }
    });
  }
  historial(): void {
    this.http.get<Evento[]>(`/api/v1/solicitudes/${this.solicitudId}/seguimiento`).subscribe({
      next: lista => this.eventos.set(lista), error: err => this.error.set(apiError(err))
    });
  }
  cargarEnvios(): void {
    this.http.get<Envio[]>(`/api/v1/solicitudes/${this.solicitudId}/envios`).subscribe({
      next: lista => this.envios.set(lista), error: err => this.error.set(apiError(err))
    });
  }
  despachar(): void {
    if (this.ocupado()) return;
    this.ocupado.set(true); this.error.set('');
    this.http.post<Envio[]>(`/api/v1/solicitudes/${this.solicitudId}/envios/despacho`,{}).subscribe({
      next: lista => { this.envios.set(lista); this.ocupado.set(false); this.mensaje.set('Salida registrada. Las motos figuran en tránsito.'); },
      error: err => { this.ocupado.set(false); this.error.set(apiError(err)); }
    });
  }
  recibir(motocicletaId: number): void {
    if (this.ocupado()) return;
    this.ocupado.set(true); this.error.set('');
    this.http.post<Envio[]>(`/api/v1/solicitudes/${this.solicitudId}/envios/recepcion`,
      {motocicletaId}).subscribe({
      next: lista => { this.envios.set(lista); this.ocupado.set(false); this.mensaje.set('Recepción confirmada y ubicaciones actualizadas.'); },
      error: err => { this.ocupado.set(false); this.error.set(apiError(err)); }
    });
  }
  avanzar(estado: string): void {
    if (estado === 'RECHAZADA') { this.abrirMotivo('RECHAZAR'); return; }
    this.http.post(`/api/v1/solicitudes/${this.solicitudId}/seguimiento`,{estado,motivo:null}).subscribe({
      next: () => { this.mensaje.set('Estado actualizado.'); this.consultar(); }, error: err => this.error.set(apiError(err))
    });
  }
  anular(): void {
    this.abrirMotivo('ANULAR');
  }
  verUnidades(linea: number): void {
    this.http.get<Unidad[]>(`/api/v1/solicitudes/${this.solicitudId}/lineas/${linea}/unidades`).subscribe({
      next: lista => this.unidades.update(actual => ({...actual,[linea]:lista})), error: err => this.error.set(apiError(err))
    });
  }
  buscar(): void {
    this.http.get<Candidata[]>('/api/v1/motocicletas/elegibles',{params:{chasis:this.chasis}}).subscribe({
      next: lista => this.candidatas.set(lista), error: err => this.error.set(apiError(err))
    });
  }
  asignar(linea: number,motocicletaId: number): void {
    this.http.post(`/api/v1/solicitudes/${this.solicitudId}/lineas/${linea}/unidades`,{motocicletaId}).subscribe({
      next: () => { this.candidatas.set([]); this.verUnidades(linea); this.mensaje.set('Unidad asignada.'); },
      error: err => this.error.set(apiError(err))
    });
  }
  retirar(linea: number,asociacion: number): void {
    this.abrirMotivo('RETIRAR', linea, asociacion);
  }
  abrirMotivo(accion: MotivoDialogo['accion'], linea?: number, asociacion?: number): void {
    this.motivo = '';
    this.motivoError.set('');
    this.error.set('');
    this.dialogo.set({accion, linea, asociacion});
  }
  cerrarMotivo(): void {
    if (this.ocupado()) return;
    this.dialogo.set(null);
    this.motivo = '';
    this.motivoError.set('');
  }
  confirmarMotivo(): void {
    const actual = this.dialogo();
    const motivo = this.motivo.trim();
    if (!actual || this.ocupado()) return;
    if (!motivo || motivo.length > 1000) {
      this.motivoError.set('Escribe un motivo de hasta 1000 caracteres.');
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    const operacion = actual.accion === 'ANULAR'
      ? this.http.post(`/api/v1/solicitudes/${this.solicitudId}/anulacion`, {motivo})
      : actual.accion === 'RECHAZAR'
        ? this.http.post(`/api/v1/solicitudes/${this.solicitudId}/seguimiento`, {estado:'RECHAZADA',motivo})
        : this.http.request('DELETE',`/api/v1/solicitudes/${this.solicitudId}/lineas/${actual.linea}/unidades/${actual.asociacion}`, {body:{motivo}});
    operacion.subscribe({
      next: () => {
        this.ocupado.set(false);
        this.cerrarMotivo();
        if (actual.accion === 'RETIRAR') {
          this.verUnidades(actual.linea!);
          this.mensaje.set('Unidad retirada.');
        } else {
          this.mensaje.set(actual.accion === 'ANULAR' ? 'Solicitud anulada.' : 'Estado actualizado.');
          this.consultar();
        }
      },
      error: err => { this.ocupado.set(false); this.error.set(apiError(err)); }
    });
  }
}

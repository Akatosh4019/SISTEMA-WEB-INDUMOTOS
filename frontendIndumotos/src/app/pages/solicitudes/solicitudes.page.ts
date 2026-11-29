import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';

interface Linea { id?: number; marca: string; modelo: string; color: string; cantidad: number }
interface OpcionMotocicleta { marca: string; modelo: string; color: string }
interface Solicitud { id: number; estado: string; solicitante: string; destinoId: number; destinoNombre: string; lineas: Linea[] }

@Component({
  selector: 'app-solicitudes',
  imports: [FormsModule],
  template: `
    <header class="page-heading"><span class="eyebrow">OPERACIÓN COMERCIAL</span><h1>Solicitudes</h1><p>Comercial solicita modelos, colores y cantidades e indica la sede de destino. Almacén prepara las unidades, confirma la solicitud y registra el traslado a tienda o despacho cuando corresponde.</p></header>
    @if (access.can('SOLICITUDES_CREAR')) {
      <section class="panel"><div class="panel-heading"><span class="eyebrow">NUEVO PEDIDO</span><h2>Nueva solicitud</h2><p>Indica la sede que recibirá las motos. Elige marca, modelo y color entre las opciones del catálogo gestionado por Administración. El borrador se conserva al salir.</p></div><form (ngSubmit)="crear()" (input)="programarBorrador()" (change)="programarBorrador()">
        <label>Destino <select required name="destino" [(ngModel)]="destinoId">
          <option [ngValue]="0">Selecciona una sede</option>
          @for (sede of sedes(); track sede.id) { <option [ngValue]="sede.id">{{sede.nombre}}</option> }
        </select></label>
        @for (linea of lineas; track $index; let i = $index) {
          <div class="linea"><label>Marca <select required [name]="'marca'+i" [(ngModel)]="linea.marca" (ngModelChange)="linea.modelo=''; linea.color=''"><option value="">Selecciona marca</option>@for (marca of marcas(); track marca) { <option [value]="marca">{{marca}}</option> }</select></label>
            <label>Modelo <select required [name]="'modelo'+i" [(ngModel)]="linea.modelo" (ngModelChange)="linea.color=''" [disabled]="!linea.marca"><option value="">Selecciona modelo</option>@for (modelo of modelos(linea.marca); track modelo) { <option [value]="modelo">{{modelo}}</option> }</select></label>
            <label>Color <select required [name]="'color'+i" [(ngModel)]="linea.color" [disabled]="!linea.modelo"><option value="">Selecciona color</option>@for (color of colores(linea.marca,linea.modelo); track color) { <option [value]="color">{{color}}</option> }</select></label>
            <label>Cantidad <input type="number" min="1" required [name]="'cantidad'+i" [(ngModel)]="linea.cantidad"></label>
            <button class="secondary" type="button" (click)="quitar(i)" [disabled]="lineas.length === 1">Quitar</button></div>
        }
        <button class="secondary add-line" type="button" (click)="agregar()">+ Agregar línea</button>
        <label>Observación <textarea name="observacion" maxlength="1000" [(ngModel)]="observacion"></textarea></label>
        <button type="submit" [disabled]="guardando() || !destinoId">{{guardando() ? 'Guardando...' : 'Enviar solicitud'}}</button>
      </form></section>
    }
    @if (error()) { <p role="alert">{{error()}}</p> }
    @if (confirmacion()) { <p role="status">{{confirmacion()}}</p> }
    <section class="panel"><div class="list-heading"><div><span class="eyebrow">CONSULTA</span><h2>Solicitudes registradas</h2></div>
      <button class="secondary" type="button" (click)="cargar()" [disabled]="cargando()">Actualizar</button></div>
      @if (cargando()) { <p>Cargando solicitudes...</p> }
      @for (solicitud of solicitudes(); track solicitud.id) {
        <details><summary><span class="request-title">{{solicitud.destinoNombre}}</span><span class="badge">{{solicitud.estado}}</span><span class="request-by">Solicitada por {{solicitud.solicitante}}</span></summary>
          <ul>
            @for (linea of solicitud.lineas; track linea.id) {
              <li>{{linea.marca}} {{linea.modelo}} · {{linea.color}} · {{linea.cantidad}} unidad(es)</li>
            }
          </ul></details>
      } @empty { @if (!cargando()) { <p>No hay solicitudes registradas.</p> } }
    </section>`,
  styles: [`:host{display:block;max-width:1120px;margin:auto;color:var(--im-navy-900)}.page-heading{margin:8px 0 26px}.eyebrow{font-size:11px;font-weight:800;letter-spacing:.14em;color:var(--im-navy-700)}h1{font-size:clamp(28px,calc(3vw / var(--im-zoom)),38px);margin:8px 0}h2{font-size:21px;margin:5px 0}p{color:var(--im-text-muted);line-height:1.55}.page-heading p{max-width:760px;margin:0}.panel{background:var(--im-card);border:1px solid var(--im-border);border-radius:16px;padding:26px;margin:20px 0;box-shadow:0 10px 30px #1836560a}.panel-heading{padding-bottom:14px;border-bottom:1px solid var(--im-navy-100)}.panel-heading p{margin:4px 0 0}form{display:grid;gap:18px;margin-top:20px}label{display:grid;gap:7px;font-size:13px;font-weight:700}input,select,textarea{width:100%;box-sizing:border-box;padding:12px;border:1px solid var(--im-border-strong);border-radius:9px;background:var(--im-card);color:var(--im-navy-900);font:inherit}input:focus,select:focus,textarea:focus{outline:2px solid var(--im-navy-300);outline-offset:1px}textarea{min-height:86px;resize:vertical}.linea{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 110px auto;gap:12px;align-items:end;padding:16px;background:var(--im-surface-soft);border:1px solid var(--im-navy-100);border-radius:12px}button{border:0;border-radius:9px;background:var(--im-fill-primary);color:var(--im-on-fill);font:inherit;font-weight:700;padding:12px 16px;cursor:pointer}button:hover:not(:disabled){background:var(--im-fill-primary-hover)}button:disabled{opacity:.55;cursor:not-allowed}.secondary{background:var(--im-navy-100);color:var(--im-navy-700)}.secondary:hover:not(:disabled){background:var(--im-border)}.add-line{justify-self:start}.list-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}details{border-top:1px solid var(--im-navy-100);padding:15px 4px}summary{display:flex;align-items:center;gap:12px;flex-wrap:wrap;cursor:pointer}.request-title{font-weight:800}.request-by{margin-left:auto;color:var(--im-text-muted);font-size:13px}.badge{padding:5px 9px;background:var(--im-info-bg);color:var(--im-navy-700);border-radius:999px;font-size:11px;font-weight:800}li{padding:5px 0}[role=alert],[role=status]{padding:12px 16px;border-radius:9px}[role=alert]{color:var(--im-danger);background:var(--im-danger-bg)}[role=status]{color:var(--im-success);background:var(--im-success-bg)}@media(max-width:850px){.linea{grid-template-columns:repeat(2,minmax(0,1fr))}.request-by{margin-left:0}}@media(max-width:560px){.panel{padding:18px}.linea{grid-template-columns:1fr}.list-heading{align-items:flex-start}}`]
})
export class SolicitudesPage implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  readonly access = inject(AuthService);
  readonly solicitudes = signal<Solicitud[]>([]);
  readonly sedes = signal<{id:number; codigo:string; nombre:string; tipo:string}[]>([]);
  readonly opciones = signal<OpcionMotocicleta[]>([]);
  readonly marcas = signal<string[]>([]);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly confirmacion = signal('');
  destinoId = 0;
  observacion = '';
  lineas: Linea[] = [{marca:'',modelo:'',color:'',cantidad:1}];
  private temporizadorBorrador?: ReturnType<typeof setTimeout>;
  private enviado = false;

  ngOnInit(): void {
    this.cargar();
    if (this.access.can('SOLICITUDES_CREAR')) {
      this.http.get<{contenido?: {destinoId?: number; observacion?: string; lineas?: Linea[]}}>(
        '/api/v1/solicitudes/borrador').subscribe({next: borrador => {
          if (!borrador.contenido || this.enviado) return;
          this.destinoId = borrador.contenido.destinoId ?? 0;
          this.observacion = borrador.contenido.observacion ?? '';
          if (Array.isArray(borrador.contenido.lineas) && borrador.contenido.lineas.length)
            this.lineas = borrador.contenido.lineas;
        }, error: err => this.error.set(apiError(err))});
      this.http.get<OpcionMotocicleta[]>('/api/v1/solicitudes/opciones-motocicleta').subscribe({
        next: opciones => { this.opciones.set(opciones); this.marcas.set([...new Set(opciones.map(o => o.marca))]); },
        error: err => this.error.set(apiError(err))
      });
      this.http.get<{id:number; codigo:string; nombre:string; tipo:string}[]>('/api/v1/ubicaciones').subscribe({
        next: sedes => this.sedes.set(sedes.filter(sede => sede.tipo === 'TIENDA' &&
          !sede.codigo?.startsWith('DEMO_'))),
        error: err => this.error.set(apiError(err))
      });
    }
  }
  ngOnDestroy(): void { clearTimeout(this.temporizadorBorrador); }
  programarBorrador(): void {
    if (this.enviado || this.guardando()) return;
    clearTimeout(this.temporizadorBorrador);
    this.temporizadorBorrador = setTimeout(() => {
      this.http.put('/api/v1/solicitudes/borrador',
        {destinoId:this.destinoId, observacion:this.observacion, lineas:this.lineas}).subscribe({
          error: err => this.error.set(apiError(err))
        });
    }, 500);
  }
  modelos(marca: string): string[] {
    return [...new Set(this.opciones().filter(o => o.marca === marca).map(o => o.modelo))];
  }
  colores(marca: string, modelo: string): string[] {
    return [...new Set(this.opciones().filter(o => o.marca === marca && o.modelo === modelo).map(o => o.color))];
  }
  agregar(): void { this.lineas.push({marca:'',modelo:'',color:'',cantidad:1}); this.programarBorrador(); }
  quitar(i: number): void { if (this.lineas.length > 1) { this.lineas.splice(i,1); this.programarBorrador(); } }
  cargar(): void {
    this.cargando.set(true);
    this.http.get<Solicitud[]>('/api/v1/solicitudes').subscribe({
      next: datos => { this.solicitudes.set(datos); this.cargando.set(false); },
      error: err => { this.error.set(apiError(err)); this.cargando.set(false); }
    });
  }
  crear(): void {
    clearTimeout(this.temporizadorBorrador);
    if (!this.destinoId || this.lineas.some(l => !this.opciones().some(o => o.marca === l.marca && o.modelo === l.modelo && o.color === l.color) || !Number.isSafeInteger(l.cantidad) || l.cantidad < 1)) {
      this.error.set('Selecciona una sede y una combinación válida de marca, modelo y color para cada línea.'); return;
    }
    this.error.set(''); this.confirmacion.set(''); this.guardando.set(true);
    this.http.post<Solicitud>('/api/v1/solicitudes', { destinoId:this.destinoId, observacion:this.observacion, lineas:this.lineas })
      .subscribe({next: creada => {
        this.enviado = true;
        this.confirmacion.set(`Solicitud #${creada.id} registrada.`);
        this.lineas = [{marca:'',modelo:'',color:'',cantidad:1}]; this.observacion=''; this.destinoId=0;
        this.http.delete('/api/v1/solicitudes/borrador').subscribe({
          next: () => { this.enviado = false; },
          error: err => { this.enviado = false; this.error.set(apiError(err)); }
        });
        this.guardando.set(false); this.cargar();
      }, error: err => { this.error.set(apiError(err)); this.guardando.set(false); }});
  }
}

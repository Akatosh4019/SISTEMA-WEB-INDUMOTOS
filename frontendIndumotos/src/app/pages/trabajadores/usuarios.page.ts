import { DatePipe } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, DestroyRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  LucideArrowRight, LucideCircle, LucideCircleCheck, LucideCopy, LucideEye, LucideEyeOff, LucideHistory,
  LucideIdCard, LucideKeyRound, LucideLoaderCircle, LucideLockKeyhole, LucideMail, LucidePencil, LucidePhone, LucideSearch,
  LucideShieldCheck, LucideStore, LucideTriangleAlert, LucideUserCheck, LucideUserPlus, LucideUserRound,
  LucideUserX, LucideUsers, LucideWandSparkles
} from '@lucide/angular';
import { EMPTY, Subject, catchError, debounceTime, switchMap, tap } from 'rxjs';
import { apiError } from '../../core/api-error';
import { contieneDatoPersonal } from '../../core/clave';
import { ReglaClave, cumpleComposicion, generarClaveTemporal as nuevaClave, reglasDeComposicion } from '../../core/clave';
import { MENSAJE_GMAIL, celularConEspacios, errorCelular, esCorreoGmail, formatearCelularEn } from '../estructura/perfil-rol';
import { AuthService } from '../../core/auth.service';
import { nombrePermiso } from '../../core/permisos';
import { ROLES_ASIGNABLES, roleName, rolConTienda as rolConTiendaBase } from '../../core/roles';
import { FilterBarComponent, FilterChip } from '../../shared/filter-bar/filter-bar.component';
import { ModalComponent } from '../../shared/modal/modal.component';

interface UsuarioCreado { id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; }
/** Lo que se muestra al terminar el alta: la contraseña inicial queda a mano para entregarla. */
interface TrabajadorRegistrado extends UsuarioCreado { clave: string; }
/** Rol activo de Roles y permisos que se puede asignar a una cuenta nueva (GET /api/v1/usuarios/roles). */
interface RolAsignable { codigo: string; nombre: string; descripcion: string | null; requiereTienda: boolean; minimoSedes?: number; maximoSedes?: number;
  /** Tipos de sede permitidos y si ve todas las sedes (PoliticaSedes en el backend). */
  tiposSede?: string[]; alcanceGlobal?: boolean; }
/** Ubicación de la empresa (almacén, tienda, taller o despacho). */
interface Tienda { id: number; nombre: string; tipo: string; activo?: boolean; }
/** Sede asignada a un trabajador (GET/PUT /api/v1/usuarios/{id}/sedes). */
export interface SedeAsignada { id: number; codigo: string; nombre: string; tipo: string; principal: boolean; }
/** Datos personales y de contacto del trabajador (GET/PUT /api/v1/usuarios/{id}/datos). */
/** Un cambio de contraseña registrado en la bitácora (nunca la contraseña). */
interface EventoClave { fecha: string; actor: string | null; origen: 'ADMINISTRACION' | 'PERFIL' | 'RECUPERACION'; }

interface DatosTrabajador {
  nombreCompleto: string; nombreUsuario: string; tipoDocumento: string | null; documento: string | null;
  telefono: string | null; correo: string | null; creadoPor: string | null; debeCambiarClave: boolean;
  /** Vencimiento de la contraseña inicial o temporal que aún no se reemplaza. */
  claveTemporalVence?: string | null;
}
interface Cuenta {
  id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; estado: string;
  tiendaNombre?: string | null; documento?: string | null; sedePrincipal?: string | null; sedes?: number;
  /** Motivo por el que su sede no cumple la regla del rol (cuentas anteriores a la regla). */
  revisarSedes?: string | null;
}
interface PaginaCuentas { items: Cuenta[]; pagina: number; tamano: number; totalElementos: number; }
export interface EventoEstado { estadoAnterior: string; estadoNuevo: string; motivo: string; actor: string; fecha: string; }
interface Excepcion { codigo: string; porRol: boolean; excepcion: string; permitido: boolean; }
export interface DetalleCuenta {
  id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string; rolNombre: string; estado: string;
  tiendaNombre: string | null; creadoEn: string; actualizadoEn: string; permisosEfectivos: string[];
  excepciones: Excepcion[]; ultimoCambioEstado: EventoEstado | null;
}
/** Trabajador que pidió recuperar su acceso (GET /api/v1/solicitudes-acceso). */
export interface SolicitudAcceso { id: number; nombreCompleto: string; nombreUsuario: string; rolCodigo: string;
  tieneCorreo: boolean; solicitadaEn: string; }
/** Resultado de aprobar: código enviado al correo o contraseña temporal para entregar en persona. */
interface Aprobacion { metodo: 'CORREO' | 'TEMPORAL'; correoEnmascarado: string | null; claveTemporal: string | null; }

/** Respuesta de /api/v1/consulta-dni: nombres de RENIEC y un usuario libre sugerido. */
export interface PersonaDni { dni: string; nombres: string; apellidoPaterno: string; apellidoMaterno: string;
  nombreCompleto: string; usuarioSugerido: string; yaRegistrado: boolean; }

export type TipoDocumento = 'DNI' | 'CE' | 'PASAPORTE' | 'OTRO';
type Pestana = 'datos' | 'accesos' | 'seguridad';
type FiltroEstado = '' | 'ACTIVO' | 'INACTIVO';

export const TIPOS_DOCUMENTO: { valor: TipoDocumento; nombre: string }[] = [
  { valor: 'DNI', nombre: 'DNI' }, { valor: 'CE', nombre: 'Carné de extranjería' },
  { valor: 'PASAPORTE', nombre: 'Pasaporte' }, { valor: 'OTRO', nombre: 'Otro' }
];

/** Roles que ven todas las sedes (respaldo si /usuarios/roles no responde). */
const ROLES_ALCANCE_GLOBAL = ['ADMIN', 'INVENTARIOS'];
const NOMBRES_TIPO_SEDE: Record<string, string> = { ALMACEN: 'Almacén', TIENDA: 'Tienda', TALLER: 'Taller', DESPACHO: 'Despacho' };

function formularioVacio() {
  return { tipoDocumento: 'DNI' as TipoDocumento, documento: '', nombreCompleto: '', nombreUsuario: '',
    telefono: '', correo: '', rolCodigo: 'ALMACEN', tiendaId: null as number | null, clave: '',
    sedes: [] as number[], sedePrincipalId: null as number | null };
}


@Component({
  selector: 'app-usuarios-page',
  imports: [FormsModule, DatePipe, RouterLink, ModalComponent, FilterBarComponent, LucideUserRound, LucideArrowRight, LucideUserPlus,
    LucideSearch, LucideIdCard, LucideLoaderCircle, LucideMail, LucidePhone, LucideShieldCheck, LucideKeyRound, LucideStore, LucideHistory,
    LucideEye, LucideEyeOff, LucideCopy, LucideCircle, LucideCircleCheck, LucideTriangleAlert, LucidePencil, LucideWandSparkles,
    LucideUserCheck, LucideUserX, LucideUsers, LucideLockKeyhole],
  templateUrl: './usuarios.page.html',
  styleUrl: './usuarios.page.css'
})
export class UsuariosPage implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  /** Roles configurados en Roles y permisos; si aún no cargan, se usa la lista conocida. */
  readonly roles = signal<RolAsignable[]>([]);
  readonly rolesAsignables = computed<RolAsignable[]>(() => this.roles().length ? this.roles()
    : ROLES_ASIGNABLES.map(codigo => ({ codigo, nombre: codigo === 'ADMIN' ? 'Administración' : roleName(codigo, codigo),
        descripcion: null, requiereTienda: rolConTiendaBase(codigo) })));
  readonly tiposDocumento = TIPOS_DOCUMENTO;
  readonly iconoNuevo = LucideUserPlus;
  readonly iconoFicha = LucideIdCard;
  private readonly busquedas = new Subject<{ pagina: number; buscar: string }>();

  // Lista
  readonly cuentas = signal<PaginaCuentas | null>(null);
  readonly listando = signal(false);
  readonly errorLista = signal('');
  busqueda = '';
  filtroRol = '';
  filtroSede = 0;
  readonly filtroEstado = signal<FiltroEstado>('');
  /** Cambia cuando cambian los filtros del panel, para recalcular las etiquetas. */
  private readonly versionFiltros = signal(0);
  readonly chips = computed<FilterChip[]>(() => {
    this.versionFiltros();
    const chips: FilterChip[] = [];
    if (this.filtroRol) chips.push({ key: 'rol', label: 'Rol', value: this.nombreRol(this.filtroRol) });
    if (this.filtroSede) chips.push({ key: 'sede', label: 'Sede', value: this.sedesEmpresa().find(t => t.id === this.filtroSede)?.nombre ?? '—' });
    return chips;
  });

  // Nuevo trabajador
  readonly nuevoAbierto = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly created = signal<TrabajadorRegistrado | null>(null);
  readonly verClaveCreada = signal(false);
  readonly claveCreadaCopiada = signal(false);
  readonly verClave = signal(false);
  readonly claveCopiada = signal(false);
  /** Se activa al intentar guardar: desde ahí se marcan en rojo los campos que faltan o están mal. */
  readonly intentado = signal(false);
  /** Campos que la persona ya dejó (al salir de ellos se revisan, sin esperar a guardar). */
  readonly tocados = signal<ReadonlySet<string>>(new Set());
  /** Se pide confirmar antes de cerrar el formulario con datos escritos. */
  readonly confirmandoSalida = signal(false);
  /** Disponibilidad del nombre de usuario: se consulta mientras se escribe. */
  readonly verificandoUsuario = signal(false);
  readonly usuarioRevisado = signal<{ nombreUsuario: string; disponible: boolean } | null>(null);
  private readonly consultasUsuario = new Subject<string>();
  form = formularioVacio();
  readonly buscandoDni = signal(false);
  readonly dniEncontrado = signal<PersonaDni | null>(null);
  readonly dniMensaje = signal('');
  /** Últimos valores puestos automáticamente: solo se reemplazan si la persona no los cambió a mano. */
  private autollenado = { nombreCompleto: '', nombreUsuario: '' };
  private readonly consultasDni = new Subject<string>();

  // Ficha
  readonly seleccionId = signal<number | null>(null);
  readonly detalle = signal<DetalleCuenta | null>(null);
  readonly datos = signal<DatosTrabajador | null>(null);
  readonly detalleCargando = signal(false);
  readonly errorDetalle = signal('');
  readonly historial = signal<EventoEstado[]>([]);
  readonly pestana = signal<Pestana>('datos');
  readonly editandoDatos = signal(false);
  readonly guardandoDatos = signal(false);
  datosForm = { nombreCompleto: '', nombreUsuario: '', tipoDocumento: 'DNI' as TipoDocumento, documento: '', telefono: '', correo: '' };
  /** Datos al abrir "Editar datos": sirven para saber si hay cambios sin guardar. */
  private datosOriginales: typeof this.datosForm | null = null;
  readonly erroresEdicion = signal<Record<string, string>>({});
  readonly confirmandoCancelar = signal(false);
  /** Todas las sedes activas de la empresa (almacenes, tiendas y talleres). */
  readonly sedesEmpresa = signal<Tienda[]>([]);
  readonly tiendas = computed(() => this.sedesEmpresa().filter(t => t.tipo === 'TIENDA'));
  readonly sedesTrabajador = signal<SedeAsignada[]>([]);
  readonly editandoSedes = signal(false);
  readonly guardandoSedes = signal(false);
  sedesForm = { sedes: [] as number[], principalId: null as number | null };
  readonly asignandoTienda = signal(false);
  tiendaDetalle = 0;
  // Estado
  readonly errorEstado = signal('');
  readonly mensajeEstado = signal('');
  readonly confirmando = signal(false);
  readonly cambiando = signal(false);
  motivo = '';
  // Restablecer contraseña
  readonly restableciendo = signal(false);
  readonly mensajeClave = signal('');
  readonly errorClave = signal('');
  readonly confirmandoClave = signal(false);
  readonly verTemporal = signal(false);
  claveTemporal = '';

  // Solicitudes de recuperación de acceso
  readonly solicitudesAcceso = signal<SolicitudAcceso[]>([]);
  readonly bandejaAbierta = signal(false);
  readonly atendiendo = signal<number | null>(null);
  readonly errorBandeja = signal('');
  readonly aprobado = signal<{ nombre: string; resultado: Aprobacion } | null>(null);
  readonly iconoBandeja = LucideKeyRound;

  readonly esPropia = computed(() => this.detalle()?.nombreUsuario?.toLowerCase() === this.auth.username().toLowerCase());

  ngOnInit(): void {
    this.iniciarConsultaDni();
    this.iniciarConsultaUsuario();
    this.cargarSolicitudesAcceso();
    if (this.auth.can('USUARIOS_CREAR'))
      this.http.get<RolAsignable[]>('/api/v1/usuarios/roles').subscribe({
        next: roles => {
          this.roles.set(roles);
          if (roles.length && !roles.some(r => r.codigo === this.form.rolCodigo)) this.form.rolCodigo = roles[0].codigo;
        },
        error: () => { /* Se usa la lista conocida de roles. */ }
      });
    if (this.auth.can('USUARIOS_CREAR') || this.auth.can('COMPANIA_CONSULTAR'))
      this.http.get<Tienda[]>('/api/v1/ubicaciones').subscribe({ next: v => this.sedesEmpresa.set(v.filter(t => t.activo !== false)) });
    this.busquedas.pipe(
      debounceTime(250),
      tap(() => { this.listando.set(true); this.errorLista.set(''); }),
      switchMap(({ pagina, buscar }) => {
        let params = new HttpParams().set('pagina', pagina).set('tamano', 10).set('buscar', buscar);
        if (this.filtroRol) params = params.set('rol', this.filtroRol);
        if (this.filtroEstado()) params = params.set('estado', this.filtroEstado());
        if (this.filtroSede) params = params.set('sede', this.filtroSede);
        return this.http.get<PaginaCuentas>('/api/v1/usuarios', { params }).pipe(catchError(err => {
          this.errorLista.set(apiError(err)); this.listando.set(false); return EMPTY;
        }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(resultado => { this.cuentas.set(resultado); this.listando.set(false); });
    this.irPagina(0);
  }

  puedeCrear(): boolean { return this.auth.can('USUARIOS_CREAR'); }
  puedeConsultar(): boolean { return this.auth.can('USUARIOS_CONSULTAR'); }
  puedeCambiarEstado(): boolean { return this.auth.can('USUARIOS_DESACTIVAR'); }

  // ---------- Lista ----------
  buscar(): void { this.irPagina(0); }
  limpiarBusqueda(): void { this.busqueda = ''; this.buscar(); }
  elegirEstado(estado: FiltroEstado): void { this.filtroEstado.set(estado); this.buscar(); }
  hayFiltros(): boolean { return !!(this.busqueda.trim() || this.filtroRol || this.filtroSede || this.filtroEstado()); }
  limpiarFiltros(): void { this.busqueda = ''; this.filtroRol = ''; this.filtroSede = 0; this.filtroEstado.set(''); this.alCambiarFiltro(); }
  alBuscar(texto: string): void { this.busqueda = texto; this.buscar(); }
  alCambiarFiltro(): void { this.versionFiltros.update(v => v + 1); this.buscar(); }
  quitarFiltro(key: string): void {
    if (key === 'rol') this.filtroRol = '';
    if (key === 'sede') this.filtroSede = 0;
    this.alCambiarFiltro();
  }
  resultadoTexto(): string {
    const total = this.cuentas()?.totalElementos;
    return total == null ? '' : `${total} ${total === 1 ? 'trabajador' : 'trabajadores'}`;
  }
  totalPaginas(resultado: PaginaCuentas): number { return Math.ceil(resultado.totalElementos / 10); }
  paginasVisibles(total: number, actual: number): number[] {
    const inicio = Math.max(0, Math.min(actual - 2, total - 5));
    return Array.from({ length: Math.min(5, total - inicio) }, (_, indice) => inicio + indice);
  }
  irPagina(pagina: number): void {
    if (pagina < 0 || (pagina > 0 && this.cuentas() && pagina >= this.totalPaginas(this.cuentas()!))) return;
    this.busquedas.next({ pagina, buscar: this.busqueda.trim() });
  }

  // ---------- Presentación ----------
  nombreRol(codigo: string): string {
    return this.roles().find(r => r.codigo === codigo)?.nombre ?? (codigo === 'ADMIN' ? 'Administración' : roleName(codigo, codigo));
  }
  /** Si el rol trabaja en una tienda concreta, según Roles y permisos (o la regla conocida). */
  rolConTienda(codigo: string): boolean {
    return this.roles().find(r => r.codigo === codigo)?.requiereTienda ?? rolConTiendaBase(codigo);
  }
  nombrePermiso(codigo: string): string { return nombrePermiso(codigo); }
  nombreTipoSede(tipo: string): string { return NOMBRES_TIPO_SEDE[tipo] ?? tipo; }
  private regla(rol: string): RolAsignable | undefined { return this.roles().find(r => r.codigo === rol); }
  /** Sedes que se pueden elegir según el rol (PoliticaSedes): p. ej. Comercial solo tiendas, Almacén almacén o despacho. */
  sedesPara(rol: string): Tienda[] {
    const tipos = this.regla(rol)?.tiposSede;
    if (tipos?.length) return this.sedesEmpresa().filter(s => tipos.includes(s.tipo));
    return this.rolConTienda(rol) ? this.tiendas() : this.sedesEmpresa();
  }
  /** Administración e Inventarios ven todas las sedes y no necesitan una; los demás roles, sí. */
  alcanceGlobal(rol: string): boolean { return this.regla(rol)?.alcanceGlobal ?? ROLES_ALCANCE_GLOBAL.includes(rol); }
  sedeObligatoria(rol: string): boolean {
    const minimo = this.regla(rol)?.minimoSedes;
    return minimo !== undefined ? minimo > 0 : !ROLES_ALCANCE_GLOBAL.includes(rol);
  }
  /** Cada trabajador trabaja en una sola sede: elegir otra reemplaza la anterior; null deja la cuenta sin sede. */
  elegirSedeNueva(id: number | null): void { this.form.sedes = id === null ? [] : [id]; this.form.sedePrincipalId = id; }
  elegirSedeFicha(id: number | null): void { this.sedesForm = { sedes: id === null ? [] : [id], principalId: id }; }
  alCambiarRol(): void {
    const permitidas = new Set(this.sedesPara(this.form.rolCodigo).map(t => t.id));
    const actual = this.form.sedes.find(id => permitidas.has(id)) ?? null;
    this.elegirSedeNueva(actual);
  }
  nombreTipo(tipo: string | null | undefined): string { return TIPOS_DOCUMENTO.find(t => t.valor === tipo)?.nombre ?? 'Documento'; }
  iniciales(nombre: string): string {
    const partes = (nombre ?? '').replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
    return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase() || '?';
  }

  // ---------- Nuevo trabajador ----------
  abrirNuevo(): void {
    this.error.set(''); this.created.set(null); this.form = formularioVacio(); this.limpiarDni();
    const roles = this.rolesAsignables();
    if (roles.length && !roles.some(r => r.codigo === this.form.rolCodigo)) this.form.rolCodigo = roles[0].codigo;
    this.verClave.set(false); this.claveCopiada.set(false); this.intentado.set(false);
    this.tocados.set(new Set()); this.confirmandoSalida.set(false); this.usuarioRevisado.set(null); this.verificandoUsuario.set(false);
    this.nuevoAbierto.set(true);
  }
  /** Cerrar (X, Cancelar o Esc): si ya se escribió algo, primero se pide confirmar para no perderlo por un clic. */
  cerrarNuevo(): void {
    if (this.busy() || !this.nuevoAbierto()) return;
    if (this.hayDatosNuevo() && !this.confirmandoSalida()) { this.confirmandoSalida.set(true); return; }
    this.descartarNuevo();
  }
  descartarNuevo(): void {
    this.nuevoAbierto.set(false); this.confirmandoSalida.set(false); this.error.set(''); this.form.clave = '';
  }
  seguirEditando(): void { this.confirmandoSalida.set(false); }
  /** Hay algo escrito o elegido en el formulario de alta. */
  hayDatosNuevo(): boolean {
    const f = this.form;
    return [f.documento, f.nombreCompleto, f.telefono, f.correo, f.nombreUsuario, f.clave].some(v => !!v?.trim()) || f.sedes.length > 0;
  }

  /** Marca un campo como revisado al salir de él: desde ahí muestra su error sin esperar a guardar. */
  tocar(campo: string): void {
    if (!this.tocados().has(campo)) this.tocados.update(t => new Set(t).add(campo));
  }
  /** El correo se guarda en minúsculas: al salir del campo se muestra igual que quedará. */
  alSalirDelCorreo(): void { this.form.correo = this.form.correo.trim().toLowerCase(); this.tocar('correo'); }

  // ---------- Nombre de usuario disponible ----------
  alEscribirUsuario(valor: string): void {
    const usuario = valor.trim().toLowerCase();
    this.usuarioRevisado.set(null);
    if (/^[a-z0-9._-]{3,80}$/.test(usuario)) { this.verificandoUsuario.set(true); this.consultasUsuario.next(usuario); }
    else this.verificandoUsuario.set(false);
  }
  /** El usuario escrito ya está ocupado por otra cuenta (según la última consulta). */
  usuarioOcupado(): boolean {
    const r = this.usuarioRevisado();
    return !!r && !r.disponible && r.nombreUsuario === this.form.nombreUsuario.trim().toLowerCase();
  }
  usuarioDisponible(): boolean {
    const r = this.usuarioRevisado();
    return !!r && r.disponible && r.nombreUsuario === this.form.nombreUsuario.trim().toLowerCase();
  }
  private iniciarConsultaUsuario(): void {
    this.consultasUsuario.pipe(
      debounceTime(400),
      switchMap(usuario => this.http.get<{ nombreUsuario: string; disponible: boolean }>('/api/v1/usuarios/disponibilidad',
        { params: { nombreUsuario: usuario } }).pipe(
        // Si la consulta falla no se bloquea el alta: la API vuelve a revisarlo al guardar.
        catchError(() => { this.verificandoUsuario.set(false); return EMPTY; }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(r => {
      if (r.nombreUsuario !== this.form.nombreUsuario.trim().toLowerCase()) return; // se cambió mientras se consultaba
      this.verificandoUsuario.set(false); this.usuarioRevisado.set(r);
    });
  }

  esDni(valor: string | null | undefined): boolean { return /^[0-9]{8}$/.test((valor ?? '').trim()); }
  /** Al completar 8 dígitos de un DNI se consulta RENIEC; otros documentos se llenan a mano. */
  alEscribirDni(valor: string): void {
    this.dniEncontrado.set(null); this.dniMensaje.set('');
    if (this.form.tipoDocumento === 'DNI' && this.esDni(valor)) this.consultasDni.next(valor.trim());
  }
  alCambiarTipo(): void { this.dniEncontrado.set(null); this.dniMensaje.set(''); this.alEscribirDni(this.form.documento); }
  buscarDni(): void { if (this.form.tipoDocumento === 'DNI' && this.esDni(this.form.documento)) this.consultasDni.next(this.form.documento.trim()); }

  private iniciarConsultaDni(): void {
    this.consultasDni.pipe(
      debounceTime(350),
      tap(() => { this.buscandoDni.set(true); this.dniEncontrado.set(null); this.dniMensaje.set(''); }),
      switchMap(dni => this.http.get<PersonaDni>(`/api/v1/consulta-dni/${dni}`).pipe(
        catchError(err => { this.buscandoDni.set(false); this.dniMensaje.set(this.mensajeDni(err)); return EMPTY; }))),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(persona => {
      this.buscandoDni.set(false);
      if (persona.dni !== this.form.documento.trim()) return; // se cambió el DNI mientras se consultaba
      this.dniEncontrado.set(persona);
      if (!this.form.nombreCompleto.trim() || this.form.nombreCompleto === this.autollenado.nombreCompleto)
        this.form.nombreCompleto = this.autollenado.nombreCompleto = persona.nombreCompleto;
      if (persona.usuarioSugerido && (!this.form.nombreUsuario.trim() || this.form.nombreUsuario === this.autollenado.nombreUsuario))
      { this.form.nombreUsuario = this.autollenado.nombreUsuario = persona.usuarioSugerido; this.alEscribirUsuario(persona.usuarioSugerido); }
    });
  }
  private mensajeDni(err: unknown): string {
    const body = (err as { error?: { error?: string } })?.error;
    if (typeof body?.error === 'string' && body.error.trim()) return body.error;
    return apiError(err);
  }
  /** El campo de celular lleva el +51 fijo: solo acepta sus 9 dígitos y los muestra como "987 654 321". */
  formatearCelular(input: HTMLInputElement): string { return formatearCelularEn(input); }

  /** Lleva el foco al primer campo con error para corregirlo sin buscarlo. */
  private enfocarPrimerError(errores: Record<string, string>): void {
    const ids: Record<string, string> = { documento: 'documentoNuevo', nombreCompleto: 'nombreCompleto', telefono: 'telefonoNuevo',
      correo: 'correoNuevo', nombreUsuario: 'nombreUsuario', sedes: 'sedesNuevo', clave: 'clave' };
    const primero = Object.keys(errores)[0];
    const el = primero ? document.getElementById(ids[primero] ?? '') : null;
    (el?.querySelector<HTMLElement>('input') ?? el)?.focus?.();
  }

  private limpiarDni(): void {
    this.buscandoDni.set(false); this.dniEncontrado.set(null); this.dniMensaje.set('');
    this.autollenado = { nombreCompleto: '', nombreUsuario: '' };
  }

  /** Errores del formulario de alta, campo por campo (en el orden en que aparecen). */
  erroresNuevo(): Record<string, string> {
    const f = this.form, e: Record<string, string> = {};
    const doc = f.documento.trim();
    if (!doc) e['documento'] = 'Escribe el número de documento.';
    else if (f.tipoDocumento === 'DNI' && !this.esDni(doc)) e['documento'] = 'El DNI debe tener 8 dígitos.';
    else if (!/^[A-Za-z0-9-]{5,20}$/.test(doc)) e['documento'] = 'Usa entre 5 y 20 letras, números o guiones.';
    if (!f.nombreCompleto.trim()) e['nombreCompleto'] = 'Escribe el nombre completo.';
    const celular = errorCelular(f.telefono, 'Escribe el celular del trabajador.');
    if (celular) e['telefono'] = celular;
    if (!f.correo.trim()) e['correo'] = 'Escribe el correo del trabajador.';
    else if (!esCorreoGmail(f.correo)) e['correo'] = MENSAJE_GMAIL;
    const usuario = f.nombreUsuario.trim();
    if (!usuario) e['nombreUsuario'] = 'Escribe el nombre de usuario.';
    else if (!/^[A-Za-z0-9._-]{3,80}$/.test(usuario)) e['nombreUsuario'] = 'Mínimo 3 caracteres: letras, números, punto, guion o guion bajo.';
    else if (this.usuarioOcupado()) e['nombreUsuario'] = 'Este usuario ya existe. Elige otro, por ejemplo agregando un número.';
    if (this.sedeObligatoria(f.rolCodigo) && !f.sedes.length && !f.tiendaId)
      e['sedes'] = this.rolConTienda(f.rolCodigo) ? 'Selecciona la tienda donde trabaja.' : 'Selecciona la sede donde trabaja.';
    if (!f.clave) e['clave'] = 'Escribe o genera la contraseña inicial.';
    else if (contieneDatoPersonal(f.clave, [f.nombreUsuario, f.nombreCompleto])) e['clave'] = 'No debe contener el nombre ni el usuario del trabajador.';
    else if (!cumpleComposicion(f.clave)) e['clave'] ='Debe tener de 12 a 100 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios.';
    return e;
  }
  /**
   * Error de un campo: después de intentar guardar o al salir del campo. Hay avisos que se muestran
   * mientras se escribe porque ya no se corrigen escribiendo más (celular que no empieza con 9, usuario ocupado).
   */
  err(campo: string): string {
    const error = this.erroresNuevo()[campo] ?? '';
    if (!error) return '';
    if (this.intentado() || this.tocados().has(campo)) return error;
    if (campo === 'telefono' && error === 'El celular debe empezar con 9.') return error;
    if (campo === 'nombreUsuario' && this.usuarioOcupado()) return error;
    return '';
  }

  generarClaveNueva(): void { this.form.clave = nuevaClave(); this.verClave.set(true); this.claveCopiada.set(false); }
  copiarClave(clave: string): void {
    navigator.clipboard?.writeText(clave).then(() => this.claveCopiada.set(true), () => this.claveCopiada.set(false));
  }
  copiarClaveCreada(): void {
    const clave = this.created()?.clave;
    if (clave) navigator.clipboard?.writeText(clave).then(() => this.claveCreadaCopiada.set(true), () => this.claveCreadaCopiada.set(false));
  }
  /** Cierra el resumen del alta (y con él, la contraseña inicial deja de estar en pantalla). */
  cerrarResumen(): void { this.created.set(null); }

  guardar(): void {
    this.created.set(null); this.error.set(''); this.intentado.set(true);
    const porCampo = this.erroresNuevo(), errores = Object.values(porCampo);
    if (errores.length) {
      this.error.set(errores.length === 1 ? errores[0] : `${errores[0]} Revisa también los demás campos marcados.`);
      this.enfocarPrimerError(porCampo); return;
    }
    // Compatibilidad: quien llene solo "tiendaId" sigue funcionando.
    if (!this.form.sedes.length && this.form.tiendaId) { this.form.sedes = [this.form.tiendaId]; this.form.sedePrincipalId = this.form.tiendaId; }
    if (this.sedeObligatoria(this.form.rolCodigo) && !this.form.sedes.length) {
      this.error.set(this.rolConTienda(this.form.rolCodigo) ? 'Selecciona la tienda donde trabaja.' : 'Selecciona la sede donde trabaja.'); return;
    }
    this.busy.set(true);
    const principal = this.form.sedePrincipalId ?? this.form.sedes[0] ?? null;
    const tiendaId = this.rolConTienda(this.form.rolCodigo) ? principal : null;
    const tipoDocumento = this.form.documento.trim() ? this.form.tipoDocumento : null;
    this.http.post<UsuarioCreado>('/api/v1/usuarios', { ...this.form, tiendaId, tipoDocumento, sedePrincipalId: principal }).subscribe({
      next: value => {
        // Se muestra el resumen con la contraseña inicial para entregarla; se borra del formulario.
        this.created.set({ ...value, clave: this.form.clave }); this.verClaveCreada.set(false); this.claveCreadaCopiada.set(false);
        this.form.clave = ''; this.busy.set(false); this.nuevoAbierto.set(false); this.confirmandoSalida.set(false);
        this.busqueda = ''; this.irPagina(0);
      },
      error: err => { this.error.set(apiError(err)); this.busy.set(false); }
    });
  }

  // ---------- Ficha ----------
  verDetalle(id: number): void {
    this.editandoDatos.set(false); this.editandoSedes.set(false); this.sedesTrabajador.set([]); this.pestana.set('datos');
    this.seleccionId.set(id); this.detalle.set(null); this.datos.set(null); this.historial.set([]); this.detalleCargando.set(true);
    this.errorDetalle.set(''); this.errorEstado.set(''); this.mensajeEstado.set('');
    this.mensajeClave.set(''); this.errorClave.set(''); this.claveTemporal = ''; this.confirmandoClave.set(false); this.verTemporal.set(false);
    this.motivo = ''; this.confirmando.set(false);
    this.http.get<DetalleCuenta>(`/api/v1/usuarios/${id}`).subscribe({
      next: cuenta => {
        if (this.seleccionId() !== id) return;
        this.detalleCargando.set(false); this.detalle.set(cuenta); this.tiendaDetalle = 0;
        this.cargarHistorial(id); this.cargarDatos(id); this.cargarSedes(id); this.cargarHistorialClave(id);
      },
      error: err => { if (this.seleccionId() !== id) return; this.detalleCargando.set(false); this.errorDetalle.set(apiError(err)); }
    });
  }
  /** Cambios de contraseña de la cuenta (fecha, autor y origen), solo para quien consulta trabajadores. */
  readonly historialClave = signal<EventoClave[]>([]);
  private cargarHistorialClave(id: number): void {
    this.historialClave.set([]);
    this.http.get<EventoClave[]>(`/api/v1/usuarios/${id}/clave/historial`).subscribe({
      next: eventos => { if (this.seleccionId() === id) this.historialClave.set(eventos); },
      error: () => this.historialClave.set([])
    });
  }
  /** Texto del origen de un cambio de contraseña para el historial. */
  origenClave(origen: string): string {
    return origen === 'PERFIL' ? 'La cambió la propia persona'
      : origen === 'RECUPERACION' ? 'Recuperación de acceso' : 'Restablecida por Administración';
  }
  /** La contraseña entregada ya venció sin que la persona la reemplace. */
  claveVencida(vence: string | null | undefined): boolean { return !!vence && new Date(vence).getTime() < Date.now(); }

  private cargarDatos(id: number): void {
    this.http.get<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`).subscribe({
      next: datos => { if (this.seleccionId() === id) this.datos.set(datos); },
      error: () => { /* Los datos de contacto son complementarios: la ficha sigue disponible. */ }
    });
  }
  private cargarSedes(id: number): void {
    this.http.get<SedeAsignada[]>(`/api/v1/usuarios/${id}/sedes`).subscribe({
      next: sedes => { if (this.seleccionId() === id) this.sedesTrabajador.set(sedes); },
      error: () => { /* Complementario: la ficha sigue disponible. */ }
    });
  }
  abrirSedes(): void {
    const actuales = this.sedesTrabajador();
    // Una sola sede: si una cuenta antigua tenía varias, se propone la principal.
    const principal = actuales.find(s => s.principal) ?? actuales[0];
    this.elegirSedeFicha(principal?.id ?? null);
    this.errorDetalle.set(''); this.editandoSedes.set(true);
  }
  guardarSedes(id: number): void {
    if (this.guardandoSedes()) return;
    this.guardandoSedes.set(true); this.errorDetalle.set('');
    this.http.put<SedeAsignada[]>(`/api/v1/usuarios/${id}/sedes`, { sedes: this.sedesForm.sedes, principalId: this.sedesForm.principalId }).subscribe({
      next: sedes => {
        this.guardandoSedes.set(false); this.editandoSedes.set(false); this.sedesTrabajador.set(sedes);
        this.irPagina(this.cuentas()?.pagina ?? 0);
      },
      error: err => { this.guardandoSedes.set(false); this.errorDetalle.set(apiError(err)); }
    });
  }
  private cargarHistorial(id: number): void {
    this.http.get<EventoEstado[]>(`/api/v1/usuarios/${id}/estado/historial`).subscribe({
      next: eventos => this.historial.set(eventos),
      error: err => this.errorDetalle.set(apiError(err))
    });
  }
  @HostListener('document:keydown.escape') cerrarDetalle(): void {
    if (this.nuevoAbierto()) { this.cerrarNuevo(); return; }
    // Con cambios sin guardar en "Editar datos", primero se pide confirmar.
    if (this.editandoDatos() && this.hayCambiosDatos() && !this.confirmandoCancelar()) { this.confirmandoCancelar.set(true); return; }
    this.editandoDatos.set(false); this.confirmandoCancelar.set(false); this.erroresEdicion.set({});
    this.seleccionId.set(null); this.detalle.set(null); this.datos.set(null);
    this.historial.set([]); this.confirmando.set(false);
  }

  abrirEdicion(id: number): void {
    const d = this.datos();
    const llenar = (x: DatosTrabajador) => {
      this.datosForm = { nombreCompleto: x.nombreCompleto, nombreUsuario: x.nombreUsuario,
        tipoDocumento: (x.tipoDocumento as TipoDocumento) ?? 'DNI', documento: x.documento ?? '',
        telefono: celularConEspacios(x.telefono), correo: x.correo ?? '' };
      this.datosOriginales = { ...this.datosForm };
      this.erroresEdicion.set({}); this.confirmandoCancelar.set(false);
      this.editandoDatos.set(true);
    };
    if (d) { llenar(d); return; }
    this.errorDetalle.set('');
    this.http.get<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`).subscribe({
      next: x => { if (this.seleccionId() === id) { this.datos.set(x); llenar(x); } },
      error: err => this.errorDetalle.set(apiError(err))
    });
  }
  /** Errores de "Editar datos", campo por campo y en el orden en que aparecen (mismas reglas que la API). */
  erroresDatos(): Record<string, string> {
    const f = this.datosForm, e: Record<string, string> = {};
    if (!f.nombreCompleto.trim()) e['nombreCompleto'] = 'Escribe el nombre completo.';
    const doc = f.documento.trim();
    if (doc && f.tipoDocumento === 'DNI' && !this.esDni(doc)) e['documento'] = 'El DNI debe tener 8 dígitos.';
    else if (doc && !/^[A-Za-z0-9-]{5,20}$/.test(doc)) e['documento'] = 'Usa entre 5 y 20 letras, números o guiones.';
    const celular = errorCelular(f.telefono, 'Escribe el celular del trabajador.');
    if (celular) e['telefono'] = celular;
    // El correo es obligatorio; uno nuevo debe ser de Gmail (el ya registrado se conserva, igual que en la API).
    const correo = f.correo.trim().toLowerCase();
    if (!correo) e['correo'] = 'Escribe el correo del trabajador.';
    else if (correo !== (this.datos()?.correo ?? '').toLowerCase() && !esCorreoGmail(correo)) e['correo'] = MENSAJE_GMAIL;
    const usuario = f.nombreUsuario.trim();
    if (!usuario) e['nombreUsuario'] = 'Escribe el nombre de usuario.';
    else if (!/^[A-Za-z0-9._-]{3,80}$/.test(usuario)) e['nombreUsuario'] = 'Mínimo 3 caracteres: letras, números, punto, guion o guion bajo.';
    return e;
  }
  errDato(campo: string): string { return this.erroresEdicion()[campo] ?? ''; }
  /** Al corregir un campo se quita su error. */
  quitarErrorDato(campo: string): void {
    if (this.erroresEdicion()[campo]) this.erroresEdicion.update(e => { const { [campo]: _, ...resto } = e; return resto; });
    this.confirmandoCancelar.set(false);
  }
  hayCambiosDatos(): boolean {
    const o = this.datosOriginales, f = this.datosForm;
    return !!o && (Object.keys(f) as (keyof typeof f)[]).some(k => (f[k] ?? '').toString().trim() !== (o[k] ?? '').toString().trim());
  }
  /** Cancelar "Editar datos": si hay cambios sin guardar, primero se pide confirmar. */
  cancelarEdicion(): void {
    if (this.guardandoDatos()) return;
    if (this.hayCambiosDatos() && !this.confirmandoCancelar()) { this.confirmandoCancelar.set(true); return; }
    this.descartarEdicion();
  }
  descartarEdicion(): void {
    this.editandoDatos.set(false); this.confirmandoCancelar.set(false); this.erroresEdicion.set({}); this.errorDetalle.set('');
  }
  guardarDatos(id: number): void {
    if (this.guardandoDatos()) return;
    this.confirmandoCancelar.set(false);
    const errores = this.erroresDatos();
    this.erroresEdicion.set(errores);
    if (Object.keys(errores).length) {
      const ids: Record<string, string> = { nombreCompleto: 'editarNombre', documento: 'editarDocumento', telefono: 'editarTelefono',
        correo: 'editarCorreo', nombreUsuario: 'editarUsuario' };
      document.getElementById(ids[Object.keys(errores)[0]] ?? '')?.focus();
      return;
    }
    this.guardandoDatos.set(true); this.errorDetalle.set('');
    const tipoDocumento = this.datosForm.documento.trim() ? this.datosForm.tipoDocumento : null;
    this.http.put(`/api/v1/usuarios/${id}/datos`, { ...this.datosForm, tipoDocumento }).subscribe({
      next: () => { this.guardandoDatos.set(false); this.editandoDatos.set(false); this.verDetalle(id); this.irPagina(this.cuentas()?.pagina ?? 0); },
      error: err => { this.guardandoDatos.set(false); this.errorDetalle.set(apiError(err)); }
    });
  }
  asignarTienda(id: number): void {
    if (!this.tiendaDetalle || this.asignandoTienda()) return;
    this.asignandoTienda.set(true); this.errorDetalle.set('');
    this.http.put(`/api/v1/usuarios/${id}/tienda`, { tiendaId: this.tiendaDetalle }).subscribe({
      next: () => { this.asignandoTienda.set(false); this.verDetalle(id); this.irPagina(this.cuentas()?.pagina ?? 0); },
      error: err => { this.asignandoTienda.set(false); this.errorDetalle.set(apiError(err)); }
    });
  }

  // ---------- Estado ----------
  pedirConfirmacion(): void {
    this.errorEstado.set('');
    if (!this.motivo.trim()) { this.errorEstado.set('Escribe el motivo del cambio.'); return; }
    this.confirmando.set(true);
  }
  cambiarEstado(): void {
    const cuenta = this.detalle();
    if (!cuenta || !this.motivo.trim()) return;
    const estado = cuenta.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.cambiando.set(true); this.errorEstado.set(''); this.mensajeEstado.set('');
    this.http.put<DetalleCuenta>(`/api/v1/usuarios/${cuenta.id}/estado`, { estado, motivo: this.motivo.trim() }).subscribe({
      next: actualizada => {
        this.detalle.set(actualizada); this.cambiando.set(false); this.confirmando.set(false); this.motivo = '';
        this.mensajeEstado.set(estado === 'INACTIVO' ? `Cuenta ${actualizada.nombreUsuario} desactivada.` : `Cuenta ${actualizada.nombreUsuario} reactivada.`);
        this.cargarHistorial(actualizada.id);
        this.irPagina(this.cuentas()?.pagina ?? 0);
      },
      error: err => { this.errorEstado.set(apiError(err)); this.cambiando.set(false); this.confirmando.set(false); }
    });
  }

  // ---------- Solicitudes de recuperación de acceso ----------
  cargarSolicitudesAcceso(): void {
    if (!this.auth.can('USUARIOS_CREAR')) return;
    this.http.get<SolicitudAcceso[]>('/api/v1/solicitudes-acceso').subscribe({
      next: lista => this.solicitudesAcceso.set(lista),
      error: () => { /* La bandeja es complementaria: la página sigue disponible. */ }
    });
  }
  abrirBandeja(): void { this.errorBandeja.set(''); this.aprobado.set(null); this.bandejaAbierta.set(true); }
  cerrarBandeja(): void { if (this.atendiendo() === null) { this.bandejaAbierta.set(false); this.aprobado.set(null); } }
  aprobarSolicitud(s: SolicitudAcceso): void {
    if (this.atendiendo() !== null) return;
    this.atendiendo.set(s.id); this.errorBandeja.set(''); this.aprobado.set(null); this.claveCopiada.set(false);
    this.http.post<Aprobacion>(`/api/v1/solicitudes-acceso/${s.id}/aprobar`, {}).subscribe({
      next: resultado => {
        this.atendiendo.set(null); this.aprobado.set({ nombre: s.nombreCompleto, resultado });
        this.solicitudesAcceso.update(l => l.filter(x => x.id !== s.id));
      },
      error: err => { this.atendiendo.set(null); this.errorBandeja.set(apiError(err)); this.cargarSolicitudesAcceso(); }
    });
  }
  rechazarSolicitud(s: SolicitudAcceso): void {
    if (this.atendiendo() !== null) return;
    if (!window.confirm(`¿Rechazar la solicitud de ${s.nombreCompleto}? Su contraseña no cambiará.`)) return;
    this.atendiendo.set(s.id); this.errorBandeja.set(''); this.aprobado.set(null);
    this.http.post(`/api/v1/solicitudes-acceso/${s.id}/rechazar`, {}).subscribe({
      next: () => { this.atendiendo.set(null); this.solicitudesAcceso.update(l => l.filter(x => x.id !== s.id)); },
      error: err => { this.atendiendo.set(null); this.errorBandeja.set(apiError(err)); this.cargarSolicitudesAcceso(); }
    });
  }

  // ---------- Restablecer contraseña ----------
  /** Reglas que exige la API para la temporal: largo, mayúscula, minúscula, número, símbolo y sin espacios. */
  reglasTemporal(): ReglaClave[] {
    const cuenta = this.detalle();
    return reglasDeComposicion(this.claveTemporal, [cuenta?.nombreUsuario, cuenta?.nombreCompleto]);
  }
  /** Reglas de la política única de contraseñas para cualquier valor (contraseña inicial o temporal). */
  reglasDe(valor: string, personales: (string | null | undefined)[] = []): ReglaClave[] { return reglasDeComposicion(valor, personales); }
  reglasCumplidas(): number { return this.reglasTemporal().filter(regla => regla.ok).length; }
  /** Vitrina es una cuenta compartida de pantalla: no se le obliga a cambiar la contraseña. */
  esCompartida(rolCodigo: string): boolean { return rolCodigo === 'VITRINA'; }
  alEscribirTemporal(): void { this.confirmandoClave.set(false); this.claveCopiada.set(false); this.errorClave.set(''); this.mensajeClave.set(''); }
  generarClaveTemporal(): void { this.claveTemporal = nuevaClave(); this.verTemporal.set(true); this.alEscribirTemporal(); }
  restablecerClave(): void {
    const cuenta = this.detalle();
    if (!cuenta || this.restableciendo()) return;
    if (!this.reglasTemporal().every(regla => regla.ok)) {
      this.confirmandoClave.set(false);
      this.errorClave.set('La contraseña temporal aún no cumple todas las reglas. Usa "Generar" para crear una válida.');
      return;
    }
    // Primer clic: pide confirmar; el segundo asigna la contraseña.
    if (!this.confirmandoClave()) { this.confirmandoClave.set(true); return; }
    this.restableciendo.set(true); this.errorClave.set(''); this.mensajeClave.set('');
    this.http.put(`/api/v1/usuarios/${cuenta.id}/clave`, { clave: this.claveTemporal }).subscribe({
      next: () => {
        this.restableciendo.set(false); this.confirmandoClave.set(false);
        this.mensajeClave.set(this.esCompartida(cuenta.rolCodigo)
          ? `Contraseña asignada a la cuenta compartida ${cuenta.nombreUsuario}. Ingrésala en el equipo de la tienda.`
          : `Contraseña temporal asignada. Entrégasela a ${cuenta.nombreCompleto}: al ingresar deberá cambiarla.`);
        this.claveTemporal = ''; this.verTemporal.set(false);
        this.cargarDatos(cuenta.id);
        this.cargarHistorialClave(cuenta.id);
      },
      error: err => { this.restableciendo.set(false); this.confirmandoClave.set(false); this.errorClave.set(apiError(err)); }
    });
  }
}

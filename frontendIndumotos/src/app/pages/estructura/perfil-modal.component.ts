import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowLeft, LucideCheck, LucideCircle, LucideCircleAlert, LucideCircleCheck, LucideClock, LucideEye, LucideEyeOff,
  LucideIdCard, LucideInfo, LucideKeyRound, LucideLock, LucideLogOut, LucidePencil, LucideShieldCheck, LucideTriangleAlert, LucideUserRound, LucideX
} from '@lucide/angular';
import { apiError } from '../../core/api-error';
import { reglasDeComposicion } from '../../core/clave';
import { AuthService } from '../../core/auth.service';
import { MENSAJE_CELULAR, MENSAJE_GMAIL, celularConEspacios, documentoCompleto, esCorreoGmail, formatearCelularEn, iniciales, normalizarCelular, perfilDeRol } from './perfil-rol';

interface Perfil {
  nombreCompleto: string;
  nombreUsuario: string;
  rolCodigo: string;
  rolNombre: string;
  estado: string;
  tiendaNombre: string | null;
  documento: string | null;
  telefono: string | null;
  correo?: string | null;
  debeCambiarClave?: boolean;
  /** Último cambio o restablecimiento de la contraseña (null si nunca cambió). */
  claveActualizadaEn?: string | null;
  /** Vencimiento de la contraseña temporal pendiente de cambio. */
  claveTemporalVence?: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

type Modo = 'ver' | 'datos' | 'clave';
type Campo = 'nombreCompleto' | 'documento' | 'telefono' | 'correo' | 'nombreUsuario';
type FormDatos = { nombreCompleto: string; tipoDocumento: string; documento: string; telefono: string; correo: string; nombreUsuario: string };
/** Datos del trabajador que guarda la API de Trabajadores (incluye tipo de documento y correo). */
interface DatosTrabajador { nombreCompleto: string; nombreUsuario: string; tipoDocumento: string | null; documento: string | null;
  telefono: string | null; correo: string | null; }

/**
 * Ventana "Mi perfil": primero muestra los datos; "Editar datos" convierte la misma pantalla en formulario.
 * - Administración edita nombre, documento, teléfono y usuario (API de datos del trabajador).
 * - Los demás roles solo editan su teléfono; nombre, documento, usuario, rol y tienda los cambia Administración.
 * - Vitrina (cuenta compartida) no tiene datos personales: solo puede cambiar su contraseña.
 */
@Component({
  selector: 'app-perfil-modal',
  imports: [FormsModule, DatePipe, LucideArrowLeft, LucideClock, LucideIdCard, LucideUserRound, LucideCheck, LucideCircle, LucideCircleAlert, LucideCircleCheck,
    LucideEye, LucideEyeOff, LucideInfo, LucideKeyRound, LucideLock, LucideLogOut, LucidePencil, LucideShieldCheck, LucideTriangleAlert, LucideX],
  templateUrl: './perfil-modal.component.html',
  styleUrl: './perfil-modal.component.css'
})
export class PerfilModalComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly cerrar = output<void>();
  /** Contraseña inicial o temporal pendiente: la ventana abre en "Crea tu contraseña" y no se puede cerrar. */
  readonly obligatorio = input(false);

  readonly perfil = signal<Perfil | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal('');
  readonly modo = signal<Modo>('ver');
  readonly guardando = signal(false);
  readonly error = signal('');
  readonly errores = signal<Partial<Record<Campo, string>>>({});
  readonly aviso = signal('');
  /** Acción pendiente mientras se pregunta si se descartan los cambios. */
  readonly descartarPara = signal<(() => void) | null>(null);

  readonly tiposDocumento = [
    { valor: 'DNI', texto: 'DNI' }, { valor: 'CE', texto: 'Carné de extranjería' },
    { valor: 'PASAPORTE', texto: 'Pasaporte' }, { valor: 'OTRO', texto: 'Otro' }
  ];
  form: FormDatos = { nombreCompleto: '', tipoDocumento: 'DNI', documento: '', telefono: '', correo: '', nombreUsuario: '' };
  /** Copia de los datos al empezar a editar: sirve para saber si hay cambios sin guardar. */
  private original: FormDatos | null = null;
  claveActual = '';
  claveNueva = '';
  confirmarClave = '';
  readonly verClave = signal<Record<string, boolean>>({});
  readonly cambiosClave = signal(0);
  private temporizadorAviso?: ReturnType<typeof setTimeout>;

  readonly reglas = computed(() => perfilDeRol(this.perfil()?.rolCodigo, this.perfil()?.tiendaNombre ?? null));
  readonly iniciales = computed(() => iniciales(this.perfil()?.nombreCompleto, this.perfil()?.nombreUsuario));
  readonly documento = computed(() => documentoCompleto(this.perfil()?.documento));
  readonly reglasClave = computed(() => {
    this.cambiosClave();
    return {
      largo: this.claveNueva.length >= 12 && this.claveNueva.length <= 100,
      distinta: !!this.claveNueva && this.claveNueva !== this.claveActual,
      coincide: !!this.claveNueva && this.claveNueva === this.confirmarClave
    };
  });

  /** Composición recomendada (mayúscula, minúscula, número y símbolo): orienta, la API exige largo y que sea distinta. */
  /** Política única de contraseñas (la misma que valida la API): largo, mayúscula, minúscula, número, símbolo y sin espacios. */
  readonly composicion = computed(() => {
    this.cambiosClave();
    const p = this.perfil();
    return reglasDeComposicion(this.claveNueva, [p?.nombreUsuario, p?.nombreCompleto]);
  });
  readonly fuerza = computed(() => {
    const tipos = this.composicion().filter(r => ['mayuscula', 'minuscula', 'numero', 'simbolo'].includes(r.clave) && r.ok).length;
    if (!this.claveNueva) return { puntos: 0, nivel: 'vacia', texto: 'Escribe tu contraseña nueva' };
    const puntos = this.reglasClave().largo ? tipos : Math.min(tipos, 1);
    if (puntos <= 1) return { puntos: Math.max(puntos, 1), nivel: 'debil', texto: 'Débil' };
    if (puntos < 4) return { puntos, nivel: 'media', texto: 'Aceptable' };
    return { puntos, nivel: 'fuerte', texto: 'Fuerte' };
  });
  readonly listaParaGuardar = computed(() => {
    const r = this.reglasClave();
    return !!this.claveActual && this.composicion().every(regla => regla.ok) && r.distinta && r.coincide;
  });

  // Cerrar la sesión en los demás dispositivos (no aplica a la cuenta compartida de Vitrina).
  readonly confirmandoSesiones = signal(false);
  readonly cerrandoSesiones = signal(false);

  cerrarOtrasSesiones(): void {
    if (this.cerrandoSesiones()) return;
    this.cerrandoSesiones.set(true); this.error.set('');
    this.http.post<{ cerradas: number }>('/api/v1/auth/perfil/cerrar-otras-sesiones', {}).subscribe({
      next: r => {
        this.cerrandoSesiones.set(false); this.confirmandoSesiones.set(false);
        this.mostrarAviso(r.cerradas === 0 ? 'No había otras sesiones abiertas'
          : r.cerradas === 1 ? 'Se cerró 1 sesión en otro dispositivo' : `Se cerraron ${r.cerradas} sesiones en otros dispositivos`);
      },
      error: err => { this.cerrandoSesiones.set(false); this.confirmandoSesiones.set(false); this.error.set(apiError(err)); }
    });
  }

  ngOnInit(): void { if (this.obligatorio()) this.modo.set('clave'); this.cargar(); }
  ngOnDestroy(): void { clearTimeout(this.temporizadorAviso); }

  cargar(): void {
    this.cargando.set(true); this.errorCarga.set('');
    this.http.get<Perfil>('/api/v1/auth/perfil').subscribe({
      next: perfil => { this.perfil.set(perfil); this.cargando.set(false); },
      error: err => { this.errorCarga.set(apiError(err)); this.cargando.set(false); }
    });
  }

  // ---------- Navegación con protección de cambios ----------

  hayCambios(): boolean {
    const p = this.perfil();
    if (!p) return false;
    if (this.modo() === 'clave') return !!(this.claveActual || this.claveNueva || this.confirmarClave);
    if (this.modo() !== 'datos') return false;
    if (!this.original) return false;
    const limpio = (f: FormDatos) => [f.nombreCompleto.trim(), f.documento ? f.tipoDocumento : '', f.documento.trim().toUpperCase(),
      f.telefono.trim(), f.correo.trim().toLowerCase(), f.nombreUsuario.trim().toLowerCase()].join('|');
    return limpio(this.form) !== limpio(this.original);
  }

  private protegido(accion: () => void): void {
    if (this.guardando()) return;
    if (this.hayCambios()) this.descartarPara.set(accion); else accion();
  }

  confirmarDescarte(): void {
    const accion = this.descartarPara();
    this.descartarPara.set(null);
    this.volverAVer();
    accion?.();
  }

  seguirEditando(): void { this.descartarPara.set(null); }
  cerrarVentana(): void { if (!this.obligatorio()) this.protegido(() => this.cerrar.emit()); }
  cancelar(): void { if (!this.obligatorio()) this.protegido(() => this.volverAVer()); }

  /** Con contraseña temporal la única salida, además de cambiarla, es cerrar la sesión. */
  salir(): void {
    if (this.guardando()) return;
    this.auth.closeSession().subscribe({ error: () => this.auth.logout() });
    void this.router.navigateByUrl('/login');
  }

  @HostListener('document:keydown.escape')
  alPulsarEscape(): void {
    if (this.descartarPara()) { this.seguirEditando(); return; }
    this.cerrarVentana();
  }

  // ---------- Editar datos ----------

  editarDatos(): void {
    const p = this.perfil();
    if (!p || this.reglas().compartida) return;
    this.limpiar();
    if (!this.reglas().editaTodo) {
      this.empezarEdicion({ nombreCompleto: p.nombreCompleto, tipoDocumento: '', documento: p.documento ?? '',
        telefono: celularConEspacios(p.telefono), correo: p.correo ?? '', nombreUsuario: p.nombreUsuario });
      return;
    }
    // Administración edita con la API de Trabajadores: se leen todos los datos para no borrar el tipo de documento ni el correo.
    const id = this.auth.access()?.usuarioId;
    if (!id) { this.error.set('No se pudo identificar tu cuenta. Vuelve a abrir tu perfil.'); return; }
    this.guardando.set(true);
    this.http.get<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`).subscribe({
      next: d => {
        this.guardando.set(false);
        this.empezarEdicion({ nombreCompleto: d.nombreCompleto, tipoDocumento: d.tipoDocumento ?? 'DNI', documento: d.documento ?? '',
          telefono: celularConEspacios(d.telefono), correo: d.correo ?? '', nombreUsuario: d.nombreUsuario });
      },
      error: err => { this.guardando.set(false); this.error.set(apiError(err)); }
    });
  }

  private empezarEdicion(datos: FormDatos): void {
    this.form = { ...datos };
    this.original = { ...datos };
    this.modo.set('datos');
  }

  cambiarClave(): void { this.limpiar(); this.modo.set('clave'); }

  private volverAVer(): void { this.limpiar(); this.original = null; this.modo.set('ver'); }

  private limpiar(): void {
    this.error.set(''); this.errores.set({});
    this.claveActual = ''; this.claveNueva = ''; this.confirmarClave = '';
    this.verClave.set({}); this.cambiosClave.update(n => n + 1);
  }

  /** Celular con +51 fijo: solo 9 dígitos, mostrados como "987 654 321". */
  formatearCelular(input: HTMLInputElement): string { return formatearCelularEn(input); }

  quitarError(campo: Campo): void {
    if (this.errores()[campo]) this.errores.update(e => ({ ...e, [campo]: undefined }));
    this.error.set('');
  }

  guardarDatos(): void {
    const p = this.perfil();
    if (this.guardando() || !p || this.modo() !== 'datos') return;
    const f = this.form, errores: Partial<Record<Campo, string>> = {};
    const telefono = normalizarCelular(f.telefono);
    if (!f.telefono.trim()) errores.telefono = 'Escribe tu celular.';
    else if (telefono === null) errores.telefono = MENSAJE_CELULAR;
    const nombre = f.nombreCompleto.trim().replace(/\s+/g, ' ');
    const documento = f.documento.trim().toUpperCase();
    const usuario = f.nombreUsuario.trim().toLowerCase();
    const correo = f.correo.trim().toLowerCase();
    if (this.reglas().editaTodo) {
      if (!nombre) errores.nombreCompleto = 'Escribe el nombre completo.';
      else if (nombre.length > 180) errores.nombreCompleto = 'Admite hasta 180 caracteres.';
      if (documento && f.tipoDocumento === 'DNI' && !/^\d{8}$/.test(documento)) errores.documento = 'El DNI debe tener 8 dígitos.';
      else if (documento && !/^[A-Z0-9-]{5,20}$/.test(documento)) errores.documento = 'De 5 a 20 letras, números o guiones, o déjalo vacío.';
      // Obligatorio; uno nuevo debe ser de Gmail (el ya registrado se conserva, igual que en la API).
      if (!correo) errores.correo = 'Escribe tu correo.';
      else if (correo !== (this.original?.correo ?? '').trim().toLowerCase() && !esCorreoGmail(correo)) errores.correo = MENSAJE_GMAIL;
      if (!/^[a-z0-9._-]{3,80}$/.test(usuario)) errores.nombreUsuario = 'De 3 a 80 letras, números, puntos, guiones o guiones bajos.';
    }
    if (Object.keys(errores).length) { this.errores.set(errores); return; }
    if (!this.hayCambios()) { this.volverAVer(); return; }

    this.guardando.set(true); this.error.set('');
    if (this.reglas().editaTodo) {
      const id = this.auth.access()?.usuarioId;
      if (!id) { this.guardando.set(false); this.error.set('No se pudo identificar tu cuenta. Vuelve a abrir tu perfil.'); return; }
      const cambiaUsuario = usuario !== p.nombreUsuario;
      this.http.put<DatosTrabajador>(`/api/v1/usuarios/${id}/datos`, { nombreCompleto: nombre, nombreUsuario: usuario,
        tipoDocumento: documento ? f.tipoDocumento : null, documento, telefono, correo }).subscribe({
        next: datos => {
          // Cambiar el usuario invalida la sesión en la API: hay que volver a ingresar con el nombre nuevo.
          if (cambiaUsuario) { this.volverAlLogin('Datos actualizados. Ingresa con tu nuevo nombre de usuario.'); return; }
          this.perfil.set({ ...p, ...datos });
          this.terminar('Datos actualizados');
        },
        error: err => { this.error.set(apiError(err)); this.guardando.set(false); }
      });
    } else {
      this.http.put<Perfil>('/api/v1/auth/perfil/telefono', { telefono }).subscribe({
        next: perfil => { this.perfil.set(perfil); this.terminar('Teléfono actualizado'); },
        error: err => { this.error.set(apiError(err)); this.guardando.set(false); }
      });
    }
  }

  // ---------- Contraseña ----------

  alternarVer(campo: string): void { this.verClave.update(v => ({ ...v, [campo]: !v[campo] })); }
  tocarClave(): void { this.cambiosClave.update(n => n + 1); if (this.error()) this.error.set(''); }

  guardarClave(): void {
    if (this.guardando()) return;
    const r = this.reglasClave();
    if (!this.claveActual) { this.error.set('Escribe tu contraseña actual.'); return; }
    if (this.composicion().some(regla => regla.clave === 'personal' && !regla.ok)) {
      this.error.set('La contraseña no debe contener tu nombre ni tu usuario.'); return;
    }
    if (!this.composicion().every(regla => regla.ok)) {
      this.error.set('La contraseña nueva debe tener de 12 a 100 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios.'); return;
    }
    if (!r.distinta) { this.error.set('La contraseña nueva debe ser distinta de la actual.'); return; }
    if (!r.coincide) { this.error.set('La confirmación no coincide con la contraseña nueva.'); return; }
    this.guardando.set(true); this.error.set('');
    this.http.put<void>('/api/v1/auth/perfil/clave', { claveActual: this.claveActual, claveNueva: this.claveNueva }).subscribe({
      next: () => this.volverAlLogin('Contraseña actualizada. Ingresa con tu contraseña nueva.'),
      error: err => { this.error.set(apiError(err)); this.guardando.set(false); }
    });
  }

  private terminar(texto: string): void {
    this.guardando.set(false);
    this.volverAVer();
    this.mostrarAviso(texto);
  }

  private mostrarAviso(texto: string): void {
    this.aviso.set(texto);
    clearTimeout(this.temporizadorAviso);
    this.temporizadorAviso = setTimeout(() => this.aviso.set(''), 3500);
  }

  private volverAlLogin(aviso: string): void {
    this.limpiar();
    this.auth.logout(aviso);
    this.cerrar.emit();
    void this.router.navigateByUrl('/login');
  }
}

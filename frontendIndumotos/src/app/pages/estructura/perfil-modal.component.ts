import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideArrowLeft, LucideCheck, LucideCircle, LucideCircleAlert, LucideCircleCheck, LucideEye, LucideEyeOff,
  LucideInfo, LucideKeyRound, LucideLock, LucidePencil, LucideShieldCheck, LucideTriangleAlert, LucideX
} from '@lucide/angular';
import { apiError } from '../../core/api-error';
import { reglasDeComposicion } from '../../core/clave';
import { AuthService } from '../../core/auth.service';
import { documentoEnmascarado, iniciales, normalizarCelular, perfilDeRol } from './perfil-rol';

interface Perfil {
  nombreCompleto: string;
  nombreUsuario: string;
  rolCodigo: string;
  rolNombre: string;
  estado: string;
  tiendaNombre: string | null;
  documento: string | null;
  telefono: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

type Modo = 'ver' | 'datos' | 'clave';
type Campo = 'nombreCompleto' | 'documento' | 'telefono' | 'nombreUsuario';

/**
 * Ventana "Mi perfil": primero muestra los datos; "Editar datos" convierte la misma pantalla en formulario.
 * - Administración edita nombre, documento, teléfono y usuario (API de datos del trabajador).
 * - Los demás roles solo editan su teléfono; nombre, documento, usuario, rol y tienda los cambia Administración.
 * - Vitrina (cuenta compartida) no tiene datos personales: solo puede cambiar su contraseña.
 */
@Component({
  selector: 'app-perfil-modal',
  imports: [FormsModule, DatePipe, LucideArrowLeft, LucideCheck, LucideCircle, LucideCircleAlert, LucideCircleCheck,
    LucideEye, LucideEyeOff, LucideInfo, LucideKeyRound, LucideLock, LucidePencil, LucideShieldCheck, LucideTriangleAlert, LucideX],
  templateUrl: './perfil-modal.component.html',
  styleUrl: './perfil-modal.component.css'
})
export class PerfilModalComponent implements OnInit, OnDestroy {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly cerrar = output<void>();
  /** Contraseña temporal pendiente: la ventana abre en "Cambiar contraseña" y no se puede cerrar. */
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

  form = { nombreCompleto: '', documento: '', telefono: '', nombreUsuario: '' };
  claveActual = '';
  claveNueva = '';
  confirmarClave = '';
  readonly verClave = signal<Record<string, boolean>>({});
  readonly cambiosClave = signal(0);
  private temporizadorAviso?: ReturnType<typeof setTimeout>;

  readonly reglas = computed(() => perfilDeRol(this.perfil()?.rolCodigo, this.perfil()?.tiendaNombre ?? null));
  readonly iniciales = computed(() => iniciales(this.perfil()?.nombreCompleto, this.perfil()?.nombreUsuario));
  readonly documento = computed(() => documentoEnmascarado(this.perfil()?.documento));
  readonly reglasClave = computed(() => {
    this.cambiosClave();
    return {
      largo: this.claveNueva.length >= 12 && this.claveNueva.length <= 100,
      distinta: !!this.claveNueva && this.claveNueva !== this.claveActual,
      coincide: !!this.claveNueva && this.claveNueva === this.confirmarClave
    };
  });

  readonly primerNombre = computed(() => (this.perfil()?.nombreCompleto ?? '').trim().split(/\s+/)[0] || 'de nuevo');
  /** Composición recomendada (mayúscula, minúscula, número y símbolo): orienta, la API exige largo y que sea distinta. */
  readonly composicion = computed(() => {
    this.cambiosClave();
    return reglasDeComposicion(this.claveNueva).filter(r => ['mayuscula', 'minuscula', 'numero', 'simbolo'].includes(r.clave));
  });
  readonly fuerza = computed(() => {
    const tipos = this.composicion().filter(r => r.ok).length;
    if (!this.claveNueva) return { puntos: 0, nivel: 'vacia', texto: 'Escribe tu contraseña nueva' };
    const puntos = this.reglasClave().largo ? tipos : Math.min(tipos, 1);
    if (puntos <= 1) return { puntos: Math.max(puntos, 1), nivel: 'debil', texto: 'Débil' };
    if (puntos < 4) return { puntos, nivel: 'media', texto: 'Aceptable' };
    return { puntos, nivel: 'fuerte', texto: 'Fuerte' };
  });
  readonly listaParaGuardar = computed(() => {
    const r = this.reglasClave();
    return !!this.claveActual && r.largo && r.distinta && r.coincide;
  });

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
    const f = this.form;
    return f.telefono.trim() !== (p.telefono ?? '') || (this.reglas().editaTodo && (
      f.nombreCompleto.trim() !== p.nombreCompleto || f.documento.trim().toUpperCase() !== (p.documento ?? '')
      || f.nombreUsuario.trim().toLowerCase() !== p.nombreUsuario));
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
    this.form = { nombreCompleto: p.nombreCompleto, documento: p.documento ?? '', telefono: p.telefono ?? '', nombreUsuario: p.nombreUsuario };
    this.modo.set('datos');
  }

  cambiarClave(): void { this.limpiar(); this.modo.set('clave'); }

  private volverAVer(): void { this.limpiar(); this.modo.set('ver'); }

  private limpiar(): void {
    this.error.set(''); this.errores.set({});
    this.claveActual = ''; this.claveNueva = ''; this.confirmarClave = '';
    this.verClave.set({}); this.cambiosClave.update(n => n + 1);
  }

  quitarError(campo: Campo): void {
    if (this.errores()[campo]) this.errores.update(e => ({ ...e, [campo]: undefined }));
    this.error.set('');
  }

  guardarDatos(): void {
    const p = this.perfil();
    if (this.guardando() || !p || this.modo() !== 'datos') return;
    const f = this.form, errores: Partial<Record<Campo, string>> = {};
    const telefono = f.telefono.trim() ? normalizarCelular(f.telefono) : '';
    if (telefono === null) errores.telefono = 'Escribe un celular de 9 dígitos que empiece con 9, o déjalo vacío.';
    const nombre = f.nombreCompleto.trim().replace(/\s+/g, ' ');
    const documento = f.documento.trim().toUpperCase();
    const usuario = f.nombreUsuario.trim().toLowerCase();
    if (this.reglas().editaTodo) {
      if (!nombre) errores.nombreCompleto = 'Escribe el nombre completo.';
      else if (nombre.length > 180) errores.nombreCompleto = 'Admite hasta 180 caracteres.';
      if (documento && !/^[A-Z0-9-]{5,20}$/.test(documento)) errores.documento = 'De 5 a 20 letras, números o guiones, o déjalo vacío.';
      if (!/^[a-z0-9._-]{3,80}$/.test(usuario)) errores.nombreUsuario = 'De 3 a 80 letras, números, puntos, guiones o guiones bajos.';
    }
    if (Object.keys(errores).length) { this.errores.set(errores); return; }
    if (!this.hayCambios()) { this.volverAVer(); return; }

    this.guardando.set(true); this.error.set('');
    if (this.reglas().editaTodo) {
      const id = this.auth.access()?.usuarioId;
      if (!id) { this.guardando.set(false); this.error.set('No se pudo identificar tu cuenta. Vuelve a abrir tu perfil.'); return; }
      const cambiaUsuario = usuario !== p.nombreUsuario;
      this.http.put<{ nombreCompleto: string; nombreUsuario: string; documento: string | null; telefono: string | null }>(
        `/api/v1/usuarios/${id}/datos`, { nombreCompleto: nombre, nombreUsuario: usuario, documento, telefono }).subscribe({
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
        next: perfil => { this.perfil.set(perfil); this.terminar(telefono ? 'Teléfono actualizado' : 'Teléfono quitado'); },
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
    if (!r.largo || !r.distinta) { this.error.set('La contraseña nueva debe tener de 12 a 100 caracteres y ser distinta de la actual.'); return; }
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

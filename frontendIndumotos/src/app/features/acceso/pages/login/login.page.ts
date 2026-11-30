import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
  LucideArrowRight, LucideChartColumn, LucideEye, LucideEyeOff, LucideKeyRound, LucideLoaderCircle, LucidePackageCheck,
  LucideTriangleAlert, LucideTruck, LucideUserRound
} from '@lucide/angular';
import { destinoSeguro } from '../../../../core/auth/auth.guard';
import { AuthService } from '../../../../core/auth/auth.service';
import { LogoComponent } from '../../../../shared/components/logo/logo.component';
import { RecuperarAccesoComponent } from '../../components/recuperar-acceso/recuperar-acceso.component';

/** Solo se guarda el nombre de usuario, nunca la contraseña. */
export const CLAVE_RECORDAR_USUARIO = 'indumotos_recordar_usuario';
/** Versión visible en el pie del acceso. */
export const VERSION_SISTEMA = '1.0';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, LogoComponent, RecuperarAccesoComponent, LucideArrowRight, LucideChartColumn, LucideEye, LucideEyeOff, LucideKeyRound,
    LucideLoaderCircle, LucidePackageCheck, LucideTriangleAlert, LucideTruck, LucideUserRound],
  templateUrl: './login.page.html',
  styleUrl: './login.page.css'
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly verClave = signal(false);
  readonly mayusculas = signal(false);
  readonly ayudaClave = signal(false);
  /** Se activa al intentar ingresar: desde ahí se marcan los campos vacíos. */
  readonly intentado = signal(false);
  readonly sessionNotice = this.auth.sessionNotice;
  readonly anio = new Date().getFullYear();
  readonly version = VERSION_SISTEMA;
  nombreUsuario = this.leerUsuarioRecordado();
  clave = '';
  recordar = !!this.nombreUsuario;

  errorUsuario(): string { return this.intentado() && !this.nombreUsuario.trim() ? 'Escribe tu nombre de usuario.' : ''; }
  errorClave(): string { return this.intentado() && !this.clave ? 'Escribe tu contraseña.' : ''; }

  /** Avisa si Bloq Mayús está activado mientras se escribe la contraseña. */
  revisarMayusculas(evento: KeyboardEvent): void {
    if (typeof evento.getModifierState === 'function') this.mayusculas.set(evento.getModifierState('CapsLock'));
  }

  entrar(): void {
    this.intentado.set(true);
    this.error.set('');
    if (!this.nombreUsuario.trim() || !this.clave) return;
    this.busy.set(true);
    this.auth.login(this.nombreUsuario, this.clave).subscribe({
      next: () => {
        this.guardarUsuarioRecordado();
        void this.router.navigateByUrl(destinoSeguro(this.ruta.snapshot.queryParamMap.get('volver')));
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.clave = '';
        this.error.set(this.mensajeError(error));
      }
    });
  }

  private mensajeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'Ocurrió un problema al ingresar. Inténtalo de nuevo.';
    if (error.status === 401) return 'Usuario o contraseña incorrectos.';
    if (error.status === 429) {
      const mensaje = (error.error as { error?: string } | null)?.error;
      return mensaje || 'Demasiados intentos. Espera unos minutos o pide ayuda a Administración.';
    }
    if (error.status === 403) {
      // Por ejemplo: la contraseña temporal venció y Administración debe asignar una nueva.
      const mensaje = (error.error as { error?: string } | null)?.error;
      if (mensaje) return mensaje;
    }
    if (error.status === 0) return 'No hay conexión con el servidor. Revisa tu internet o avisa a soporte técnico.';
    return 'El sistema no está disponible en este momento. Inténtalo de nuevo en unos minutos.';
  }

  private leerUsuarioRecordado(): string {
    try { return localStorage.getItem(CLAVE_RECORDAR_USUARIO) ?? ''; } catch { return ''; }
  }

  private guardarUsuarioRecordado(): void {
    try {
      if (this.recordar) localStorage.setItem(CLAVE_RECORDAR_USUARIO, this.nombreUsuario.trim().toLowerCase());
      else localStorage.removeItem(CLAVE_RECORDAR_USUARIO);
    } catch { /* almacenamiento no disponible */ }
  }
}

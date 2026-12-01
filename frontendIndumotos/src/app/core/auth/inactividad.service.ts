import { DOCUMENT } from '@angular/common';
import { Injectable, NgZone, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';

/** Sin tocar el sistema durante este tiempo, se muestra el aviso. */
export const AVISO_MS = 24 * 60_000;
/** Tiempo que dura el aviso antes de cerrar la sesión. */
export const CUENTA_REGRESIVA_S = 60;
/** Mientras la persona trabaja (aunque no guarde), el pase se renueva si le quedan menos de 10 minutos. */
const RENOVAR_SI_QUEDA_MS = 10 * 60_000;
/** Se considera "trabajando" si hubo actividad en los últimos 2 minutos. */
const ACTIVA_MS = 2 * 60_000;
const REVISION_MS = 15_000;
const EVENTOS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Aviso antes de cerrar la sesión por inactividad.
 * - El servidor cierra la sesión tras 30 minutos sin renovarla; aquí se avisa antes (a los 24 minutos sin actividad).
 * - Mientras la persona trabaja (escribe, hace clic), se renueva el pase aunque no guarde nada,
 *   así no pierde un formulario largo.
 */
@Injectable({ providedIn: 'root' })
export class InactividadService {
  private readonly auth = inject(AuthService);
  private readonly zona = inject(NgZone);
  private readonly document = inject(DOCUMENT);

  /** Segundos restantes del aviso; null cuando no se muestra. */
  readonly segundosRestantes = signal<number | null>(null);

  private ultimaActividad = Date.now();
  private revision?: ReturnType<typeof setInterval>;
  private cuenta?: ReturnType<typeof setInterval>;
  private alCerrar: () => void = () => {};
  private readonly registrar = () => { if (this.segundosRestantes() === null) this.ultimaActividad = Date.now(); };

  /** Empieza a vigilar. `alCerrar` se llama cuando se acaba el tiempo del aviso. */
  iniciar(alCerrar: () => void): void {
    this.detener();
    this.alCerrar = alCerrar;
    this.ultimaActividad = Date.now();
    this.zona.runOutsideAngular(() => {
      for (const e of EVENTOS) this.document.addEventListener(e, this.registrar, { passive: true });
    });
    this.revision = setInterval(() => this.revisar(), REVISION_MS);
  }

  detener(): void {
    for (const e of EVENTOS) this.document.removeEventListener(e, this.registrar);
    clearInterval(this.revision); clearInterval(this.cuenta);
    this.revision = this.cuenta = undefined;
    this.segundosRestantes.set(null);
  }

  /** "Seguir conectado": renueva la sesión y oculta el aviso. */
  seguir(): void {
    clearInterval(this.cuenta); this.cuenta = undefined;
    this.segundosRestantes.set(null);
    this.ultimaActividad = Date.now();
    this.auth.ensureToken(true).subscribe(token => { if (!token) this.cerrar(); });
  }

  revisar(ahora = Date.now()): void {
    if (this.auth.sesionCerrada()) { this.detener(); return; }
    if (this.segundosRestantes() !== null) return;
    const inactivo = ahora - this.ultimaActividad;
    if (inactivo >= AVISO_MS) { this.mostrarAviso(); return; }
    if (inactivo < ACTIVA_MS && this.auth.tiempoRestante() < RENOVAR_SI_QUEDA_MS) this.auth.ensureToken(true).subscribe();
  }

  private mostrarAviso(): void {
    this.segundosRestantes.set(CUENTA_REGRESIVA_S);
    this.cuenta = setInterval(() => {
      const quedan = (this.segundosRestantes() ?? 0) - 1;
      if (quedan <= 0) this.cerrar(); else this.segundosRestantes.set(quedan);
    }, 1000);
  }

  private cerrar(): void {
    this.detener();
    this.alCerrar();
  }
}

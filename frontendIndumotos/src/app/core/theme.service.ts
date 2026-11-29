import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';

export type Tema = 'light' | 'dark';
/** Lo que eligió la persona: un tema fijo o seguir al sistema operativo. */
export type PreferenciaTema = Tema | 'sistema';

/** Clave de localStorage; index.html la lee antes de arrancar Angular para evitar parpadeo. */
export const CLAVE_TEMA = 'indumotos_tema';

/** Color de la barra del navegador móvil para cada tema. */
const COLOR_NAVEGADOR: Record<Tema, string> = { light: '#193d61', dark: '#0e1722' };

/**
 * Tema visual de la web (claro u oscuro).
 * Si la persona eligió uno, se guarda en este navegador y se respeta en las siguientes visitas;
 * mientras no elija, sigue la preferencia del sistema operativo.
 * El tema solo cambia variables CSS (tokens.css): no afecta datos, permisos ni sesión.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly sistema = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  private readonly elegido = signal<Tema | null>(this.leerPreferencia());
  private readonly sistemaOscuro = signal(this.sistema?.matches ?? false);

  /** Tema que se está mostrando. */
  readonly tema = computed<Tema>(() => this.elegido() ?? (this.sistemaOscuro() ? 'dark' : 'light'));
  readonly oscuro = computed(() => this.tema() === 'dark');
  readonly preferencia = computed<PreferenciaTema>(() => this.elegido() ?? 'sistema');

  constructor() {
    this.sistema?.addEventListener?.('change', e => this.sistemaOscuro.set(e.matches));
    effect(() => this.aplicar(this.tema()));
  }

  /** Cambia entre claro y oscuro y recuerda la elección. */
  alternar(): void { this.establecer(this.oscuro() ? 'light' : 'dark'); }

  establecer(tema: Tema): void {
    this.elegido.set(tema);
    try { this.document.defaultView?.localStorage.setItem(CLAVE_TEMA, tema); } catch { /* almacenamiento no disponible */ }
  }

  /** Vuelve a seguir el modo del sistema operativo (olvida la elección guardada). */
  usarSistema(): void {
    this.elegido.set(null);
    try { this.document.defaultView?.localStorage.removeItem(CLAVE_TEMA); } catch { /* almacenamiento no disponible */ }
  }

  elegir(preferencia: PreferenciaTema): void { if (preferencia === 'sistema') this.usarSistema(); else this.establecer(preferencia); }

  private leerPreferencia(): Tema | null {
    try {
      const valor = this.document.defaultView?.localStorage.getItem(CLAVE_TEMA);
      return valor === 'light' || valor === 'dark' ? valor : null;
    } catch { return null; }
  }

  private aplicar(tema: Tema): void {
    const raiz = this.document.documentElement;
    raiz.setAttribute('data-theme', tema);
    this.document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOR_NAVEGADOR[tema]);
  }
}

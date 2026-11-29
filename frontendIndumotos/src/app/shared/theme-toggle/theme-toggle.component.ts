import { Component, inject, input } from '@angular/core';
import { LucideMoon, LucideSun } from '@lucide/angular';
import { ThemeService } from '../../core/theme.service';

/**
 * Botón para alternar entre modo claro y oscuro.
 * variant="surface" para fondos claros/tarjetas (barra superior, acceso);
 * variant="sidebar" para el menú lateral oscuro.
 */
@Component({
  selector: 'app-theme-toggle',
  imports: [LucideMoon, LucideSun],
  template: `
    <button type="button" class="theme-toggle" [class.on-sidebar]="variant() === 'sidebar'"
            [attr.aria-pressed]="theme.oscuro()" [attr.aria-label]="etiqueta()" [title]="etiqueta()"
            (click)="theme.alternar()">
      @if (theme.oscuro()) { <svg lucideSun [size]="18" aria-hidden="true"></svg> }
      @else { <svg lucideMoon [size]="18" aria-hidden="true"></svg> }
      @if (conTexto()) { <span>{{ theme.oscuro() ? 'Modo claro' : 'Modo oscuro' }}</span> }
    </button>`,
  styles: [`
    :host { display: inline-flex; }
    .theme-toggle {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--im-space-2);
      min-width: 38px; height: 38px; padding: 0 var(--im-space-2);
      border: 1px solid var(--im-border); border-radius: var(--im-radius-sm);
      background: var(--im-card); color: var(--im-navy-700);
      font: inherit; font-size: var(--im-text-xs); font-weight: 700; cursor: pointer;
      transition: background .16s, border-color .16s, color .16s;
    }
    .theme-toggle:hover { background: var(--im-navy-50); border-color: var(--im-navy-300); }
    .theme-toggle:focus-visible { outline: 2px solid var(--im-navy-700); outline-offset: 2px; }
    .theme-toggle.on-sidebar { border-color: rgba(255, 255, 255, .14); background: rgba(255, 255, 255, .06); color: #fff; }
    .theme-toggle.on-sidebar:hover { background: rgba(255, 255, 255, .12); }
    .theme-toggle.on-sidebar:focus-visible { outline-color: var(--im-yellow-500); }
  `]
})
export class ThemeToggleComponent {
  readonly theme = inject(ThemeService);
  readonly variant = input<'surface' | 'sidebar'>('surface');
  readonly conTexto = input(false);

  etiqueta(): string { return this.theme.oscuro() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'; }
}

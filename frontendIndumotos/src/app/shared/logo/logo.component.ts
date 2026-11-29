import { Component, input } from '@angular/core';

/**
 * Logo oficial de Indumotos: wordmark de trazo fino y tres barras inclinadas
 * (amarilla, azul, amarilla). Es vectorial, así que se ve nítido a cualquier tamaño.
 *
 * - `tono="claro"`: letras blancas, para fondos oscuros (menú lateral, panel del login).
 * - `tono="oscuro"`: letras azul marino, para fondos claros.
 * El ancho lo define quien lo usa (por ejemplo `width: 168px`); el alto se ajusta solo.
 */
@Component({
  selector: 'app-logo',
  host: { '[class.oscuro]': "tono() === 'oscuro'" },
  template: `
    <svg viewBox="-6 -6 550 70" role="img" [attr.aria-label]="etiqueta()" focusable="false">
      <g class="letras" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M0 0V40" />
        <path d="M14 40V0L58 40V0" />
        <path d="M72 0H116A8 8 0 0 1 124 8V32A8 8 0 0 1 116 40H72" />
        <path d="M138 0V32A8 8 0 0 0 146 40H182A8 8 0 0 0 190 32V0" />
        <path d="M204 40V0L234 32L264 0V40" />
        <path d="M286 0H326A8 8 0 0 1 334 8V32A8 8 0 0 1 326 40H286A8 8 0 0 1 278 32V8A8 8 0 0 1 286 0Z" />
        <path d="M348 0H396M372 0V40" />
        <path d="M418 0H458A8 8 0 0 1 466 8V32A8 8 0 0 1 458 40H418A8 8 0 0 1 410 32V8A8 8 0 0 1 418 0Z" />
        <path d="M532 0H488A8 8 0 0 0 480 8V12A8 8 0 0 0 488 20H524A8 8 0 0 1 532 28V32A8 8 0 0 1 524 40H480" />
      </g>
      <polygon class="barra amarilla" points="2,50 132,50 129,56 -1,56" />
      <polygon class="barra azul" points="146,50 334,50 331,56 143,56" />
      <polygon class="barra amarilla" points="348,50 540,50 537,56 345,56" />
    </svg>`,
  styles: [`
    :host { display: inline-block; width: 168px; line-height: 0; color: #fff; }
    :host(.oscuro) { color: var(--im-navy-900, #102a49); }
    svg { width: 100%; height: auto; overflow: visible; }
    .amarilla { fill: #f2c230; }
    .azul { fill: #2257a6; }
    :host(.oscuro) .azul { fill: var(--im-navy-700, #193d61); }
  `]
})
export class LogoComponent {
  readonly tono = input<'claro' | 'oscuro'>('claro');
  readonly etiqueta = input('Indumotos');
}

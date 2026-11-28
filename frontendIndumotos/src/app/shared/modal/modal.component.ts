import {
  Component, ElementRef, OnDestroy, OnInit, afterNextRender, computed, inject, input, output, viewChild
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { LucideDynamicIcon, LucideIcon, LucideX } from '@lucide/angular';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

/** Pila de modales abiertos: Escape solo cierra el que está encima. */
const pila: ModalComponent[] = [];
let secuencia = 0;

/**
 * Modal estándar de Indumotos.
 *
 * Tamaños fijos (usa siempre estos):
 *  - sm  480px · confirmaciones y avisos
 *  - md  640px · formularios cortos
 *  - lg  880px · formularios con varias secciones
 *  - xl 1120px · detalles con fotos o tablas
 *
 * Contenido proyectado:
 *  - por defecto ............ cuerpo (desplazable)
 *  - [modalBadge] ........... badge junto al título
 *  - [modalFooter] .......... acciones del pie (fijas)
 *  - [modalFooterStart] ..... acción secundaria a la izquierda del pie
 */
@Component({
  selector: 'app-modal',
  imports: [LucideDynamicIcon, LucideX],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.css'
})
export class ModalComponent implements OnInit, OnDestroy {
  private readonly document = inject(DOCUMENT);

  readonly title = input.required<string>();
  readonly eyebrow = input<string>('');
  readonly subtitle = input<string>('');
  readonly icon = input<LucideIcon | null>(null);
  readonly size = input<ModalSize>('md');
  readonly role = input<'dialog' | 'alertdialog'>('dialog');
  /** Clase extra para el panel (para estilos o pruebas). */
  readonly panelClass = input<string>('');
  /** Clase extra para el fondo oscuro. */
  readonly overlayClass = input<string>('');
  /** Bloquea el cierre mientras se guarda algo. */
  readonly closeDisabled = input<boolean>(false);
  readonly closeLabel = input<string>('Cerrar');
  /** Altura fija (útil cuando el contenido cambia y no debe "saltar"). */
  readonly fixedHeight = input<boolean>(false);

  readonly closed = output<void>();

  /** Id del título (opcional). Si no se indica se genera uno único. */
  readonly headingId = input<string>('');
  private readonly autoId = `im-modal-title-${++secuencia}`;
  readonly titleId = computed(() => this.headingId() || this.autoId);
  readonly panelClasses = computed(() =>
    `im-modal im-modal--${this.size()} ${this.fixedHeight() ? 'im-modal--fixed' : ''} ${this.panelClass()}`.trim());

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private focoPrevio: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => this.panel().nativeElement.focus({ preventScroll: true }));
  }

  ngOnInit(): void {
    this.focoPrevio = this.document.activeElement as HTMLElement | null;
    pila.push(this);
    this.document.body.classList.add('im-modal-open');
    this.document.addEventListener('keydown', this.onKeydown);
  }

  ngOnDestroy(): void {
    const i = pila.indexOf(this);
    if (i >= 0) pila.splice(i, 1);
    if (!pila.length) this.document.body.classList.remove('im-modal-open');
    this.document.removeEventListener('keydown', this.onKeydown);
    this.focoPrevio?.focus?.({ preventScroll: true });
  }

  cerrar(): void {
    if (this.closeDisabled()) return;
    // Sale de la pila de inmediato: un segundo Escape rápido va al modal de abajo.
    const i = pila.indexOf(this);
    if (i >= 0) pila.splice(i, 1);
    this.closed.emit();
  }

  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (pila[pila.length - 1] !== this) return;
    if (event.key === 'Escape') { event.stopPropagation(); this.cerrar(); return; }
    if (event.key === 'Tab') this.atraparFoco(event);
  };

  /** Mantiene el foco del teclado dentro del modal. */
  private atraparFoco(event: KeyboardEvent): void {
    const enfocables = Array.from(this.panel().nativeElement.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
    if (!enfocables.length) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    const activo = this.document.activeElement;
    if (event.shiftKey && (activo === primero || activo === this.panel().nativeElement)) { event.preventDefault(); ultimo.focus(); }
    else if (!event.shiftKey && activo === ultimo) { event.preventDefault(); primero.focus(); }
  }
}

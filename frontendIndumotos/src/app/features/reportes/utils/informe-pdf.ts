import { Component, ViewEncapsulation, input } from '@angular/core';
import { LogoComponent } from '../../../shared/components/logo/logo.component';

/** Clase del <body> mientras se imprime el informe: activa los estilos de impresión de Reportes. */
export const CLASE_INFORME = 'informe-pdf';

/**
 * Abre el diálogo de impresión del navegador con el diseño de informe ("Guardar como PDF").
 * Imprime siempre en modo claro y pone un nombre de archivo útil; al cerrar el diálogo deja todo como estaba.
 * No usa librerías: el PDF lo genera el propio navegador.
 */
export function imprimirInforme(doc: Document, nombreArchivo: string, alTerminar?: () => void): void {
  const raiz = doc.documentElement, vista = doc.defaultView;
  if (!vista) return;
  const tema = raiz.getAttribute('data-theme'), titulo = doc.title;
  let restaurado = false;
  const restaurar = () => {
    if (restaurado) return; restaurado = true;
    doc.body.classList.remove(CLASE_INFORME);
    if (tema === null) raiz.removeAttribute('data-theme'); else raiz.setAttribute('data-theme', tema);
    doc.title = titulo;
    vista.removeEventListener('afterprint', restaurar);
    alTerminar?.();
  };
  raiz.setAttribute('data-theme', 'light');
  doc.body.classList.add(CLASE_INFORME);
  doc.title = nombreArchivo;
  vista.addEventListener('afterprint', restaurar);
  vista.print();
}

/** Encabezado que solo aparece en el PDF: logo, título, periodo, quién lo generó y aviso de uso interno. */
@Component({
  selector: 'app-informe-encabezado',
  imports: [LogoComponent],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="informe-encabezado" aria-hidden="true">
      <div class="informe-marca"><app-logo tono="oscuro" /></div>
      <div class="informe-datos">
        <strong>{{ titulo() }}</strong>
        <span>{{ detalle() }}</span>
        <span>Generado el {{ generado() }}@if (usuario()) { por {{ usuario() }} }</span>
      </div>
    </div>
  `,
  styles: [`
    .informe-encabezado, .informe-pie { display: none; }

    @media print {
      @page { size: A4; margin: 12mm 12mm 14mm; @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 9px sans-serif; color: #64748b; } }

      body.informe-pdf { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      /* Solo el informe: sin menú, barra superior, botones ni filtros. */
      body.informe-pdf .sidebar, body.informe-pdf .topbar, body.informe-pdf .im-page-actions, body.informe-pdf .filtros,
      body.informe-pdf .im-segmented, body.informe-pdf .im-tabs, body.informe-pdf .im-table-footer, body.informe-pdf .tooltip, body.informe-pdf .hit, body.informe-pdf .im-page-head .im-eyebrow,
      body.informe-pdf app-modal, body.informe-pdf .im-panel-head p, body.informe-pdf .im-skeleton { display: none !important; }
      body.informe-pdf .app-layout, body.informe-pdf .main-column { display: block !important; height: auto !important; overflow: visible !important; }
      body.informe-pdf .content { max-width: none !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; }

      body.informe-pdf .informe-encabezado { display: flex; align-items: center; justify-content: space-between; gap: 16px;
        padding: 0 0 10px; margin-bottom: 14px; border-bottom: 3px solid #0b2a5b; }
      body.informe-pdf .informe-marca app-logo { display: block; height: 34px; }
      body.informe-pdf .informe-datos { display: grid; gap: 2px; text-align: right; font-size: 10px; color: #475569; }
      body.informe-pdf .informe-datos strong { font-size: 15px; color: #0b2a5b; }
      body.informe-pdf .informe-pie { display: block; margin: 16px 0 0; padding-top: 8px; border-top: 1px solid #cbd5e1; font-size: 9px; color: #64748b; }

      /* El título de la página ya va en el encabezado del informe. */
      body.informe-pdf .im-page-head { display: none !important; }
      body.informe-pdf .reports-page, body.informe-pdf .content > * { gap: 12px !important; }
      body.informe-pdf .im-stats { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; gap: 8px !important; }
      body.informe-pdf .im-stat, body.informe-pdf .im-panel { box-shadow: none !important; border: 1px solid #cbd5e1 !important; break-inside: avoid; }
      body.informe-pdf .im-panel { padding: 12px !important; }
      body.informe-pdf .im-panel-head { margin-bottom: 6px !important; }
      body.informe-pdf .im-panel-head h2 { font-size: 13px !important; }
      body.informe-pdf .grid-2 { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 12px !important; }
      body.informe-pdf .chart svg { max-height: 200px; }
      /* Las tablas largas sí pueden partirse entre páginas, pero no a mitad de una fila. */
      body.informe-pdf app-rotacion-stock .im-panel { break-inside: auto; }
      body.informe-pdf .im-table-wrap { overflow: visible !important; max-height: none !important; border: 0 !important; }
      body.informe-pdf .im-table { font-size: 9.5px !important; }
      body.informe-pdf .im-table th, body.informe-pdf .im-table td { padding: 4px 6px !important; }
      body.informe-pdf .im-table thead { display: table-header-group; }
      body.informe-pdf .im-table tr { break-inside: avoid; }
      body.informe-pdf .col-opc { display: table-cell !important; }
      body.informe-pdf .is-loading { opacity: 1 !important; }
    }
  `]
})
export class InformeEncabezadoComponent {
  readonly titulo = input('Reporte de ventas y stock');
  readonly detalle = input('');
  readonly usuario = input<string | null | undefined>(null);
  readonly generado = input('');
}

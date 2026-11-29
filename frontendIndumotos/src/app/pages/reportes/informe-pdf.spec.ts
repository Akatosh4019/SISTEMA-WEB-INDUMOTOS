import { CLASE_INFORME, imprimirInforme } from './informe-pdf';

describe('Exportar informe a PDF', () => {
  afterEach(() => vi.restoreAllMocks());

  it('imprime en modo claro con el nombre del archivo y luego deja todo como estaba', () => {
    const raiz = document.documentElement;
    raiz.setAttribute('data-theme', 'dark');
    document.title = 'Indumotos';
    let durante: { tema: string | null; clase: boolean; titulo: string } | null = null;
    vi.spyOn(window, 'print').mockImplementation(() => {
      durante = { tema: raiz.getAttribute('data-theme'), clase: document.body.classList.contains(CLASE_INFORME), titulo: document.title };
    });

    const alTerminar = vi.fn();
    imprimirInforme(document, 'Reporte Indumotos 2026-11-29', alTerminar);
    expect(durante).toEqual({ tema: 'light', clase: true, titulo: 'Reporte Indumotos 2026-11-29' });

    window.dispatchEvent(new Event('afterprint'));
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    expect(document.body.classList.contains(CLASE_INFORME)).toBe(false);
    expect(document.title).toBe('Indumotos');
    expect(alTerminar).toHaveBeenCalledOnce();
  });
});

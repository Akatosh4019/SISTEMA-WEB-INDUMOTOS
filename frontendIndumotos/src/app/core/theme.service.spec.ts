import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { CLAVE_TEMA, ThemeService } from './theme.service';

describe('ThemeService', () => {
  const raiz = document.documentElement;
  let sistemaOscuro = false;
  let oyente: ((e: { matches: boolean }) => void) | undefined;

  beforeEach(() => {
    localStorage.clear();
    raiz.removeAttribute('data-theme');
    sistemaOscuro = false; oyente = undefined;
    // jsdom no implementa matchMedia: se simula la preferencia del sistema.
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: () => ({
      matches: sistemaOscuro,
      addEventListener: (_: string, fn: (e: { matches: boolean }) => void) => { oyente = fn; }
    }) as unknown as MediaQueryList });
  });
  afterEach(() => {
    vi.restoreAllMocks(); localStorage.clear(); raiz.removeAttribute('data-theme');
    delete (window as { matchMedia?: unknown }).matchMedia;
  });

  function crear(): ThemeService {
    const servicio = TestBed.inject(ThemeService);
    TestBed.tick();
    return servicio;
  }

  it('sin preferencia guardada sigue el tema del sistema y reacciona a sus cambios', () => {
    sistemaOscuro = true;
    const theme = crear();
    expect(theme.tema()).toBe('dark');
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    oyente?.({ matches: false });
    TestBed.tick();
    expect(theme.tema()).toBe('light');
    expect(raiz.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(CLAVE_TEMA)).toBeNull();
  });

  it('alterna el tema, lo aplica a toda la página y lo recuerda', () => {
    const theme = crear();
    expect(theme.tema()).toBe('light');
    theme.alternar();
    TestBed.tick();
    expect(theme.oscuro()).toBe(true);
    expect(raiz.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('dark');
    theme.alternar();
    TestBed.tick();
    expect(raiz.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('light');
  });

  it('la preferencia guardada prevalece sobre la del sistema', () => {
    localStorage.setItem(CLAVE_TEMA, 'light');
    sistemaOscuro = true;
    const theme = crear();
    expect(theme.tema()).toBe('light');
    oyente?.({ matches: true });
    TestBed.tick();
    expect(theme.tema()).toBe('light');
  });

  it('ignora valores guardados no válidos', () => {
    localStorage.setItem(CLAVE_TEMA, 'morado');
    expect(crear().tema()).toBe('light');
  });

  it('sigue funcionando si el almacenamiento del navegador no está disponible', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado'); });
    const theme = crear();
    expect(theme.tema()).toBe('light');
    theme.establecer('dark');
    TestBed.tick();
    expect(raiz.getAttribute('data-theme')).toBe('dark');
  });
});

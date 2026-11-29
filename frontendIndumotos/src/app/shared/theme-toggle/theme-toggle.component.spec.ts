import { TestBed } from '@angular/core/testing';
import { CLAVE_TEMA } from '../../core/theme.service';
import { ThemeToggleComponent } from './theme-toggle.component';

describe('ThemeToggleComponent', () => {
  beforeEach(() => { localStorage.setItem(CLAVE_TEMA, 'light'); });
  afterEach(() => { localStorage.clear(); document.documentElement.removeAttribute('data-theme'); });

  it('anuncia el estado, cambia el tema al pulsarlo y actualiza su texto', () => {
    const fixture = TestBed.createComponent(ThemeToggleComponent);
    fixture.componentRef.setInput('conTexto', true);
    fixture.detectChanges();
    const boton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(boton.getAttribute('aria-pressed')).toBe('false');
    expect(boton.getAttribute('aria-label')).toBe('Cambiar a modo oscuro');
    expect(boton.textContent).toContain('Modo oscuro');
    boton.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(boton.getAttribute('aria-pressed')).toBe('true');
    expect(boton.getAttribute('aria-label')).toBe('Cambiar a modo claro');
    expect(boton.textContent).toContain('Modo claro');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('dark');
  });
});

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { destinoSeguro, rutaDeRegreso } from './auth.guard';
import { AVISO_MS, CUENTA_REGRESIVA_S, InactividadService } from './inactividad.service';
import { ThemeService } from '../theme/theme.service';

describe('Volver a la pantalla anterior', () => {
  it('solo acepta rutas internas del sistema', () => {
    expect(rutaDeRegreso('/app/inventario')).toEqual({ volver: '/app/inventario' });
    expect(rutaDeRegreso('/app')).toEqual({});
    expect(rutaDeRegreso('/login')).toEqual({});
    expect(destinoSeguro('/app/llegadas?estado=PENDIENTE')).toBe('/app/llegadas?estado=PENDIENTE');
    expect(destinoSeguro('https://otro-sitio.com')).toBe('/app');
    expect(destinoSeguro('//otro-sitio.com/app')).toBe('/app');
    expect(destinoSeguro('/application')).toBe('/app');
    expect(destinoSeguro(null)).toBe('/app');
  });
});

describe('Aviso de inactividad', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); sessionStorage.clear(); });

  function crear() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { servicio: TestBed.inject(InactividadService), http: TestBed.inject(HttpTestingController) };
  }

  it('avisa tras el tiempo sin actividad y cierra la sesión si nadie responde', () => {
    const { servicio } = crear();
    const cerrar = vi.fn();
    servicio.iniciar(cerrar);
    vi.advanceTimersByTime(AVISO_MS - 15_000);
    expect(servicio.segundosRestantes()).toBeNull();
    vi.advanceTimersByTime(15_000);
    expect(servicio.segundosRestantes()).toBe(CUENTA_REGRESIVA_S);
    vi.advanceTimersByTime(CUENTA_REGRESIVA_S * 1000);
    expect(cerrar).toHaveBeenCalledTimes(1);
    expect(servicio.segundosRestantes()).toBeNull();
  });

  it('"Seguir conectado" renueva la sesión y oculta el aviso', () => {
    const { servicio, http } = crear();
    const cerrar = vi.fn();
    servicio.iniciar(cerrar);
    vi.advanceTimersByTime(AVISO_MS + 15_000);
    servicio.seguir();
    expect(servicio.segundosRestantes()).toBeNull();
    http.expectOne('/api/v1/auth/refresh').flush({ accessToken: 'nuevo', tokenType: 'Bearer', expiresIn: 900 });
    vi.advanceTimersByTime(CUENTA_REGRESIVA_S * 1000);
    expect(cerrar).not.toHaveBeenCalled();
    servicio.detener();
  });

  it('la actividad (clic o tecla) reinicia el tiempo', () => {
    const { servicio } = crear();
    servicio.iniciar(vi.fn());
    vi.advanceTimersByTime(AVISO_MS - 60_000);
    document.dispatchEvent(new KeyboardEvent('keydown'));
    vi.advanceTimersByTime(120_000);
    expect(servicio.segundosRestantes()).toBeNull();
    servicio.detener();
  });
});

describe('Apariencia', () => {
  it('permite elegir claro, oscuro o según el sistema', () => {
    TestBed.configureTestingModule({});
    const tema = TestBed.inject(ThemeService);
    tema.elegir('dark');
    expect(tema.preferencia()).toBe('dark');
    expect(localStorage.getItem('indumotos_tema')).toBe('dark');
    tema.elegir('sistema');
    expect(tema.preferencia()).toBe('sistema');
    expect(localStorage.getItem('indumotos_tema')).toBeNull();
  });
});

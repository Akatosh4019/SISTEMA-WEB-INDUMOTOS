import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, HostListener, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import {
  LucideBike, LucideChartColumn, LucideCheck, LucideChevronsUpDown, LucideClipboardList, LucideDynamicIcon, LucideIcon,
  LucideLayoutDashboard, LucideLogOut, LucideMapPin, LucideMenu, LucidePackage, LucideRoute,
  LucideMonitor, LucideMoon, LucideReceipt, LucideShieldCheck, LucideSun, LucideTimer, LucideTruck, LucideUserRound, LucideUsers,
  LucideWrench, LucideX
} from '@lucide/angular';
import { AuthService } from '../../core/auth.service';
import { roleName } from '../../core/roles';
import { rutaDeRegreso } from '../../core/auth.guard';
import { InactividadService } from '../../core/inactividad.service';
import { PreferenciaTema, ThemeService } from '../../core/theme.service';
import { ModalComponent } from '../../shared/modal/modal.component';
import { PerfilModalComponent } from './perfil-modal.component';
import { LogoComponent } from '../../shared/logo/logo.component';

interface NavItem {
  label: string;
  route: string;
  icon: LucideIcon;
  /** Basta con uno de estos permisos para ver la opción. Vacío = siempre visible. */
  permissions: string[];
  /** Si se indica, además del permiso el rol debe ser uno de estos (la bandeja lo exige en el servidor). */
  roles?: string[];
  exact?: boolean;
}

interface NavSection { title: string; items: NavItem[]; }

const NAV: NavSection[] = [
  {
    title: 'Operaciones',
    items: [
      { label: 'Inicio', route: '/app', icon: LucideLayoutDashboard, permissions: [], exact: true },
      { label: 'Inventario', route: '/app/inventario', icon: LucidePackage, permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR', 'FICHAS_REGISTRAR'] },
      { label: 'Llegadas', route: '/app/llegadas', icon: LucideTruck, permissions: ['LLEGADAS_REGISTRAR', 'INVENTARIO_CONSULTAR'] }
    ]
  },
  {
    title: 'Ventas',
    items: [
      { label: 'Buscar motos', route: '/app/ventas/buscar', icon: LucideBike, permissions: ['COMERCIAL_BUSCAR'] },
      { label: 'Solicitudes de venta', route: '/app/ventas/solicitudes', icon: LucideClipboardList,
        permissions: ['VENTA_SOLICITAR', 'VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] },
      { label: 'Registro de ventas', route: '/app/ventas/registro', icon: LucideReceipt, permissions: ['VENTAS_REGISTRAR'] },
      { label: 'Pedidos de ensamblaje', route: '/app/ventas/ensamblaje', icon: LucideWrench,
        permissions: ['VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'], roles: ['ADMIN', 'FACTURACION', 'ALMACEN', 'ENSAMBLAJE'] }
    ]
  },
  {
    title: 'Distribución',
    items: [
      { label: 'Reposición de tienda', route: '/app/solicitudes', icon: LucideClipboardList, permissions: ['SOLICITUDES_CONSULTAR'] },
      { label: 'Seguimiento', route: '/app/seguimiento', icon: LucideRoute, permissions: ['SOLICITUDES_CONSULTAR', 'UBICACIONES_CONSULTAR'] },
      { label: 'Ubicaciones', route: '/app/ubicaciones', icon: LucideMapPin, permissions: ['UBICACIONES_CONSULTAR'] }
    ]
  },
  {
    title: 'Administración',
    items: [
      { label: 'Modelos', route: '/app/modelos', icon: LucideBike, permissions: ['CATALOGO_GESTIONAR'] },
      { label: 'Trabajadores', route: '/app/usuarios', icon: LucideUsers, permissions: ['USUARIOS_CREAR', 'USUARIOS_CONSULTAR'] },
      { label: 'Roles y permisos', route: '/app/permisos', icon: LucideShieldCheck, permissions: ['PERMISOS_ASIGNAR'] }
    ]
  },
  {
    title: 'Análisis',
    items: [
      { label: 'Reportes', route: '/app/reportes', icon: LucideChartColumn, permissions: ['REPORTES_CONSULTAR'] }
    ]
  }
];

@Component({
  selector: 'app-shell-page',
  imports: [
    RouterLink, RouterLinkActive, RouterOutlet, PerfilModalComponent, ModalComponent, LogoComponent, LucideDynamicIcon,
    LucideMenu, LucideX, LucideChevronsUpDown, LucideUserRound, LucideLogOut, LucideSun, LucideMoon, LucideMonitor, LucideCheck
  ],
  templateUrl: './shell.page.html',
  styleUrl: './shell.page.css'
})
export class ShellPage {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly menuOpen = signal(false);
  readonly profileOpen = signal(false);
  readonly profileMenuOpen = signal(false);
  readonly logoutError = signal('');
  readonly logoutBusy = signal(false);
  readonly tema = inject(ThemeService);
  readonly inactividad = inject(InactividadService);
  readonly iconoAviso = LucideTimer;
  readonly apariencias: { valor: PreferenciaTema; nombre: string }[] = [
    { valor: 'light', nombre: 'Claro' }, { valor: 'dark', nombre: 'Oscuro' }, { valor: 'sistema', nombre: 'Según el sistema' }];

  readonly username = computed(() => this.auth.access()?.nombreUsuario || this.auth.username() || 'Usuario');
  readonly roleName = computed(() => roleName(this.auth.access()?.rolCodigo, 'Cargando perfil'));
  readonly initials = computed(() => this.username().slice(0, 2).toUpperCase());

  /** Secciones del menú filtradas por los permisos de la cuenta. */
  readonly sections = computed(() => {
    this.auth.access();
    return NAV
      .map(section => ({ ...section, items: section.items.filter(item => this.visible(item)) }))
      .filter(section => section.items.length > 0);
  });

  private readonly url = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url }
  );

  readonly isLlegadas = computed(() => this.url().startsWith('/app/llegadas'));
  readonly pageTitle = computed(() => {
    const path = this.url().split('?')[0];
    const items = NAV.flatMap(s => s.items);
    return items.find(i => i.route !== '/app' && path.startsWith(i.route))?.label ?? 'Inicio';
  });

  /** La cuenta usa una contraseña entregada por Administración y debe cambiarla. */
  readonly debeCambiarClave = signal(false);
  /** La sede de la cuenta no cumple la regla de su rol (PoliticaSedes); Vitrina no muestra avisos. */
  readonly avisoSede = computed(() => {
    const acceso = this.auth.access();
    return acceso && acceso.modo !== 'PANTALLA' ? acceso.avisoSede ?? null : null;
  });
  private readonly http = inject(HttpClient);

  constructor() {
    // Una cuenta de pantalla (Vitrina) nunca recibe el aviso de inactividad; lo decide el backend (modo).
    const modo = computed(() => { const acceso = this.auth.access(); return acceso ? acceso.modo ?? 'TRABAJADOR' : null; });
    effect(() => {
      const actual = modo();
      if (actual === null) return;
      untracked(() => actual === 'PANTALLA' ? this.inactividad.detener() : this.inactividad.iniciar(() => this.cerrarPorInactividad()));
    });
    inject(DestroyRef).onDestroy(() => this.inactividad.detener());
    this.auth.loadAccess().subscribe({ error: () => { /* El interceptor gestiona 401. */ } });
    this.http.get<{ debeCambiarClave?: boolean }>('/api/v1/auth/perfil').subscribe({
      next: perfil => this.debeCambiarClave.set(!!perfil.debeCambiarClave),
      error: () => { /* Aviso opcional: no bloquea el uso del sistema. */ }
    });
  }

  cerrarPerfil(): void { this.profileOpen.set(false); }

  private visible(item: NavItem): boolean {
    if (item.roles && !item.roles.includes(this.auth.access()?.rolCodigo ?? '')) return false;
    return item.permissions.length === 0 || item.permissions.some(p => this.auth.can(p));
  }

  @HostListener('document:keydown.escape')
  closeMenu(): void { this.menuOpen.set(false); this.profileMenuOpen.set(false); }

  abrirPerfil(): void {
    this.profileMenuOpen.set(false);
    this.profileOpen.set(true);
    this.menuOpen.set(false);
  }

  /** Se acabó el tiempo del aviso: se cierra la sesión y, al volver a entrar, regresa a esta pantalla. */
  cerrarPorInactividad(): void {
    const volver = rutaDeRegreso(this.router.url);
    const terminar = () => {
      this.auth.logout('Tu sesión se cerró por inactividad. Ingresa de nuevo para continuar.');
      void this.router.navigate(['/login'], { queryParams: volver });
    };
    this.auth.closeSession().subscribe({ next: terminar, error: terminar });
  }

  salir(): void {
    if (this.logoutBusy()) return;
    this.inactividad.detener();
    this.profileMenuOpen.set(false);
    this.logoutError.set('');
    this.logoutBusy.set(true);
    this.auth.closeSession().subscribe({
      next: () => void this.router.navigateByUrl('/login'),
      error: () => {
        this.logoutBusy.set(false);
        this.logoutError.set('No se pudo cerrar la sesión. Inténtalo de nuevo.');
      }
    });
  }
}

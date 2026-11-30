import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideArrowUpRight, LucideBike, LucideChartColumn, LucideClipboardList, LucideDynamicIcon, LucideIcon,
  LucidePackagePlus, LucideRoute, LucideSearch, LucideShieldCheck, LucideTruck, LucideUserPlus
} from '@lucide/angular';
import { AuthService } from '../../../../core/auth/auth.service';
import { roleName } from '../../../../core/auth/roles';

interface QuickAction {
  kicker: string;
  title: string;
  copy: string;
  route: string;
  icon: LucideIcon;
  permissions: string[];
  queryParams?: Record<string, string | number>;
}

const ACTIONS: QuickAction[] = [
  { kicker: 'Recepción', title: 'Registrar llegada', copy: 'Anota la guía y las cantidades recibidas para iniciar el registro.', route: '/app/llegadas', icon: LucideTruck, permissions: ['LLEGADAS_REGISTRAR'] },
  { kicker: 'Inventario', title: 'Registrar ficha', copy: 'Asocia una motocicleta a la llegada que le corresponde.', route: '/app/inventario', queryParams: { registro: 1 }, icon: LucidePackagePlus, permissions: ['FICHAS_REGISTRAR'] },
  { kicker: 'Catálogo', title: 'Modelos y fichas técnicas', copy: 'Marcas, colores, ficha técnica y fotos para Inventario, Comercial y la vitrina.', route: '/app/modelos', icon: LucideBike, permissions: ['CATALOGO_GESTIONAR'] },
  { kicker: 'Comercial', title: 'Solicitar motocicletas', copy: 'Elige modelos, cantidades y la sede que los recibirá.', route: '/app/solicitudes', icon: LucideClipboardList, permissions: ['SOLICITUDES_CREAR'] },
  { kicker: 'Preparación', title: 'Atender solicitudes', copy: 'Asigna los chasis y confirma cuando esté todo preparado.', route: '/app/seguimiento', icon: LucideRoute, permissions: ['SOLICITUDES_AVANZAR'] },
  { kicker: 'Consulta', title: 'Inventario de motocicletas', copy: 'Consulta fichas, disponibilidad y diferencias según tu rol.', route: '/app/inventario', icon: LucideSearch, permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR'] },
  { kicker: 'Administración', title: 'Crear cuenta', copy: 'Registra una cuenta individual para un trabajador autorizado.', route: '/app/usuarios', icon: LucideUserPlus, permissions: ['USUARIOS_CREAR'] },
  { kicker: 'Reportes', title: 'Ventas y stock', copy: 'Modelos más y menos vendidos, ventas por periodo y stock por modelo.', route: '/app/reportes', icon: LucideChartColumn, permissions: ['REPORTES_CONSULTAR'] },
  { kicker: 'Acceso', title: 'Roles y permisos', copy: 'Consulta y ajusta el acceso de cada cuenta.', route: '/app/permisos', icon: LucideShieldCheck, permissions: ['PERMISOS_ASIGNAR'] }
];

const ORIENTACION: Record<string, string> = {
  ALMACEN: 'Registra las guías recibidas, prepara las motos solicitadas y confirma los movimientos hacia su sede.',
  INVENTARIOS: 'Mantén el catálogo, registra cada motocicleta de una llegada y consulta sus fichas.',
  COMERCIAL: 'Consulta el inventario y solicita las motos que necesita tu sede.',
  FACTURACION: 'Consulta la disponibilidad y reporta diferencias de datos para su revisión.',
  ENSAMBLAJE: 'Consulta las solicitudes asignadas y registra su preparación.'
};

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, LucideDynamicIcon, LucideArrowUpRight],
  templateUrl: './home.page.html',
  styleUrl: './home.page.css'
})
export class HomePage {
  private readonly auth = inject(AuthService);

  readonly roleName = computed(() => roleName(this.auth.access()?.rolCodigo));
  readonly orientacion = computed(() =>
    ORIENTACION[this.auth.access()?.rolCodigo ?? ''] ?? 'Consulta el inventario y administra las operaciones y accesos del equipo.');
  readonly actions = computed(() => {
    this.auth.access();
    return ACTIONS.filter(a => a.permissions.some(p => this.auth.can(p)));
  });
  readonly saludo = (() => {
    const h = new Date().getHours();
    return h < 5 ? 'Buenas noches' : h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  })();
  readonly hoy = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
}

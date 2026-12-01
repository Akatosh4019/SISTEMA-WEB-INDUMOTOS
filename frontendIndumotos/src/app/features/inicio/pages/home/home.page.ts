import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InicioApi } from '../../data/inicio.api';
import { RouterLink } from '@angular/router';
import {
  LucideArrowUpRight, LucideBike, LucideChartColumn, LucideClipboardList, LucideDynamicIcon, LucideIcon,
  LucideMapPin, LucidePackage, LucidePackagePlus, LucideRoute, LucideSearch, LucideShieldCheck, LucideTruck, LucideUserPlus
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

const COMERCIAL_ACTIONS: QuickAction[] = [
  { kicker: 'Consulta', title: 'Buscar motos', copy: 'Encuentra una moto y consulta su foto, ubicación y estado.', route: '/app/ventas/buscar', icon: LucideSearch, permissions: ['COMERCIAL_BUSCAR'] },
  { kicker: 'Ventas', title: 'Mis solicitudes de venta', copy: 'Revisa si Facturación ya vio o atendió tus solicitudes.', route: '/app/ventas/solicitudes', icon: LucideClipboardList, permissions: ['VENTA_SOLICITAR'] },
  { kicker: 'Abastecimiento', title: 'Reposición de tienda', copy: 'Solicita modelos, colores y cantidades para abastecer tu tienda.', route: '/app/solicitudes', icon: LucideTruck, permissions: ['SOLICITUDES_CREAR', 'SOLICITUDES_CONSULTAR'] },
  { kicker: 'Distribución', title: 'Seguimiento de reposiciones', copy: 'Consulta el avance de tus pedidos y confirma su recepción.', route: '/app/seguimiento', icon: LucideRoute, permissions: ['SOLICITUDES_CONSULTAR'] }
];

const FACTURACION_ACTIONS: QuickAction[] = [
  { kicker: 'Control de datos', title: 'Inventario', copy: 'Consulta las fichas y reporta datos que no coinciden con la moto.', route: '/app/inventario', icon: LucideShieldCheck, permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR'] },
  { kicker: 'Consulta', title: 'Buscar motos', copy: 'Consulta fotos, ubicación y estado antes de vender o pedir ensamblaje.', route: '/app/ventas/buscar', icon: LucideSearch, permissions: ['COMERCIAL_BUSCAR'] },
  { kicker: 'Atención comercial', title: 'Solicitudes de venta', copy: 'Revisa y atiende las solicitudes enviadas por los comerciantes.', route: '/app/ventas/solicitudes', icon: LucideClipboardList, permissions: ['VENTA_ATENDER'] },
  { kicker: 'Ventas', title: 'Registro de ventas', copy: 'Registra una venta, adjunta comprobantes y consulta su seguimiento.', route: '/app/ventas/iniciar', icon: LucideChartColumn, permissions: ['VENTAS_REGISTRAR'] },
  { kicker: 'Taller', title: 'Ensamblaje', copy: 'Envía pedidos al mecánico y consulta si están en espera, armándose o listos.', route: '/app/ventas/ensamblaje', icon: LucideBike, permissions: ['VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] },
  { kicker: 'Abastecimiento', title: 'Reposición de tienda', copy: 'Revisa los pedidos de las tiendas y coordina su atención con Almacén.', route: '/app/solicitudes', icon: LucideTruck, permissions: ['SOLICITUDES_CONSULTAR'] },
];

const ALMACEN_ACTIONS: QuickAction[] = [
  { kicker: 'Inventario', title: 'Inventario', copy: 'Consulta las fichas, la ubicación y el estado de las motocicletas registradas.', route: '/app/inventario', icon: LucidePackage, permissions: ['INVENTARIO_CONSULTAR', 'DISPONIBILIDAD_CONSULTAR', 'FICHAS_REGISTRAR'] },
  { kicker: 'Recepción', title: 'Llegadas', copy: 'Registra las guías y las cantidades de motos recibidas en almacén.', route: '/app/llegadas', icon: LucideTruck, permissions: ['LLEGADAS_REGISTRAR', 'INVENTARIO_CONSULTAR'] },
  { kicker: 'Consulta', title: 'Buscar motos', copy: 'Encuentra una motocicleta por chasis o filtros y consulta su foto y estado.', route: '/app/ventas/buscar', icon: LucideSearch, permissions: ['COMERCIAL_BUSCAR'] },
  { kicker: 'Preparación', title: 'Ensamblaje', copy: 'Consulta tus pedidos asignados y registra el avance del ensamblaje.', route: '/app/ventas/ensamblaje', icon: LucideBike, permissions: ['VENTA_ATENDER', 'PREPARACION_ACTUALIZAR'] },
  { kicker: 'Abastecimiento', title: 'Reposición de tienda', copy: 'Revisa las solicitudes de motocicletas para abastecer las tiendas.', route: '/app/solicitudes', icon: LucideClipboardList, permissions: ['SOLICITUDES_CONSULTAR'] },
  { kicker: 'Distribución', title: 'Seguimiento', copy: 'Consulta y atiende los movimientos de las reposiciones según tus permisos.', route: '/app/seguimiento', icon: LucideRoute, permissions: ['SOLICITUDES_CONSULTAR', 'UBICACIONES_CONSULTAR'] },
  { kicker: 'Sedes', title: 'Ubicaciones', copy: 'Consulta los almacenes y las tiendas registrados en el sistema.', route: '/app/ubicaciones', icon: LucideMapPin, permissions: ['UBICACIONES_CONSULTAR'] },
];

const INVENTARIOS_ACTIONS: QuickAction[] = ALMACEN_ACTIONS
  .filter(a => a.route !== '/app/solicitudes')
  .map(a => a.route === '/app/llegadas'
    ? {...a, copy: 'Consulta las guías recibidas y registra las fichas de sus motocicletas.'}
    : a);

const ORIENTACION: Record<string, string> = {
  ALMACEN: 'Registra las guías recibidas, prepara las motos solicitadas y confirma los movimientos hacia su sede.',
  INVENTARIOS: 'Mantén el catálogo, registra cada motocicleta de una llegada y consulta sus fichas.',
  COMERCIAL: 'Consulta las motos disponibles y gestiona tus solicitudes de venta y reposición.',
  FACTURACION: 'Atiende solicitudes de venta, registra las ventas y coordina el ensamblaje y la reposición de las tiendas.',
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

  readonly inicioOperativo=computed(()=>['COMERCIAL','FACTURACION','ALMACEN'].includes(this.auth.access()?.rolCodigo??''));
  readonly tresColumnas=computed(()=>['FACTURACION','ALMACEN','INVENTARIOS'].includes(this.auth.access()?.rolCodigo??''));
  readonly roleName = computed(() => roleName(this.auth.access()?.rolCodigo));
  readonly orientacion = computed(() =>
    ORIENTACION[this.auth.access()?.rolCodigo ?? ''] ?? 'Consulta el inventario y administra las operaciones y accesos del equipo.');
  readonly actions = computed(() => {
    this.auth.access();
    const rol=this.auth.access()?.rolCodigo;
    const acciones=rol==='COMERCIAL'?COMERCIAL_ACTIONS:rol==='FACTURACION'?FACTURACION_ACTIONS:rol==='ALMACEN'?ALMACEN_ACTIONS:rol==='INVENTARIOS'?INVENTARIOS_ACTIONS:ACTIONS;
    return acciones.filter(a => a.permissions.some(p => this.auth.can(p)));
  });
  private readonly ahora=signal(new Date());
  private readonly nombreRegistrado=signal('');
  readonly nombrePersona=computed(()=>{
    const nombre=this.nombreRegistrado().trim().split(/\s+/)[0]||this.auth.access()?.nombreUsuario||this.auth.username()||'';
    return nombre?nombre.charAt(0).toLocaleUpperCase('es-PE')+nombre.slice(1):'';
  });
  readonly saludo=computed(()=>{
    const h=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Lima',hour:'2-digit',hourCycle:'h23'}).format(this.ahora()));
    return h<5?'Buenas noches':h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches';
  });
  readonly hoy=computed(()=>new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',weekday:'long',day:'numeric',month:'long'}).format(this.ahora()));
  constructor(){
    const destroy=inject(DestroyRef);
    inject(InicioApi).perfil().pipe(takeUntilDestroyed(destroy)).subscribe({next:p=>this.nombreRegistrado.set(p.nombreCompleto||p.nombreUsuario),error:()=>{}});
    const reloj=setInterval(()=>this.ahora.set(new Date()),60000);
    destroy.onDestroy(()=>clearInterval(reloj));
  }
}

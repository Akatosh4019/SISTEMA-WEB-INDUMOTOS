import { LucideIcon } from '@lucide/angular';

/** Capa de modelos de shell: contratos que intercambia con la API. */
export interface NavItem {
  label: string;
  route: string;
  icon: LucideIcon;
  /** Basta con uno de estos permisos para ver la opción. Vacío = siempre visible. */
  permissions: string[];
  exact?: boolean;
}
export interface NavSection { title: string; items: NavItem[]; }

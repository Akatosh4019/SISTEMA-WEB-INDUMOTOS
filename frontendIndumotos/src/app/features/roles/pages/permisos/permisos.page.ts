import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideCheck, LucideDynamicIcon, LucideInfo, LucideKeyRound, LucideLock, LucideMonitor, LucidePencil, LucidePlus,
  LucideSearch, LucideShieldCheck, LucideTrash2, LucideUsers
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';
import { agruparPorArea } from '../../models/grupos-permisos.model';

export interface Rol { id: number; codigo: string; nombre: string; descripcion: string | null; estado: string; trabajadores: number; permisos: number; base: boolean; }
/** {@code bloqueo}: motivo (del backend) por el que la casilla no se puede cambiar en este rol. */
export interface Permiso { codigo: string; nombre: string; descripcion: string | null; asignado: boolean; bloqueo: string | null; }
/** {@code rolFijo}: motivo (del backend) por el que los permisos del rol son de solo lectura. */
export interface Detalle { rol: Rol; rolFijo: string | null; permisos: Permiso[]; }

/** Administración → Roles y permisos. Las reglas de qué se puede marcar vienen del backend. */
@Component({
  selector: 'app-permisos-page',
  imports: [FormsModule, ModalComponent, LucideDynamicIcon, LucideCheck, LucideInfo, LucideKeyRound, LucideLock,
    LucideMonitor, LucidePencil, LucidePlus, LucideSearch, LucideShieldCheck, LucideTrash2, LucideUsers],
  templateUrl: './permisos.page.html',
  styleUrl: './permisos.page.css'
})
export class PermisosPage {
  private readonly http = inject(HttpClient);

  readonly iconoRol = LucideShieldCheck;
  readonly iconoForm = LucideKeyRound;

  readonly roles = signal<Rol[]>([]);
  readonly cargando = signal(false);
  readonly errorLista = signal('');
  readonly aviso = signal('');

  // Detalle de permisos
  readonly detalle = signal<Detalle | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly seleccionados = signal<Set<string>>(new Set());
  readonly filtro = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly confirmarEliminar = signal(false);

  // Formulario de rol
  readonly formularioAbierto = signal(false);
  readonly rolEditado = signal<Rol | null>(null);
  readonly errorRol = signal('');
  formRol = { codigo: '', nombre: '', descripcion: '', estado: 'ACTIVO' };

  /** El rol se puede editar si está activo y el backend no lo marca como fijo. */
  readonly editable = computed(() => { const d = this.detalle(); return !!d && !d.rolFijo && d.rol.estado === 'ACTIVO'; });

  readonly grupos = computed(() => {
    const d = this.detalle(); if (!d) return [];
    const q = this.normalizar(this.filtro());
    const visibles = d.permisos.filter(p => !q || this.normalizar(`${p.nombre} ${p.descripcion ?? ''} ${p.codigo}`).includes(q));
    return agruparPorArea(visibles);
  });

  readonly asignados = computed(() => this.seleccionados().size);
  readonly cambios = computed(() => {
    const d = this.detalle(); const sel = this.seleccionados();
    return !!d && d.permisos.some(p => p.asignado !== sel.has(p.codigo));
  });

  constructor() { this.cargar(); }

  cargar(): void {
    this.cargando.set(true); this.errorLista.set('');
    this.http.get<Rol[]>('/api/v1/roles').subscribe({
      next: roles => { this.roles.set(roles); this.cargando.set(false); },
      error: err => { this.errorLista.set(apiError(err)); this.cargando.set(false); }
    });
  }

  private normalizar(v: string): string { return v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

  private mostrarAviso(texto: string): void {
    this.aviso.set(texto);
    setTimeout(() => { if (this.aviso() === texto) this.aviso.set(''); }, 4000);
  }

  esVitrina(rol: Rol): boolean { return rol.codigo === 'VITRINA'; }
  esFijo(rol: Rol): boolean { return rol.codigo === 'ADMIN' || this.esVitrina(rol); }

  // ---------- Permisos del rol ----------

  abrir(rol: Rol): void {
    this.detalle.set(null); this.error.set(''); this.filtro.set(''); this.confirmarEliminar.set(false);
    this.cargandoDetalle.set(true);
    this.http.get<Detalle>(`/api/v1/roles/${rol.codigo}`).subscribe({
      next: d => { this.aplicar(d); this.cargandoDetalle.set(false); },
      error: err => { this.cargandoDetalle.set(false); this.errorLista.set(apiError(err)); }
    });
  }

  private aplicar(d: Detalle): void {
    this.detalle.set(d);
    this.seleccionados.set(new Set(d.permisos.filter(p => p.asignado).map(p => p.codigo)));
  }

  cerrar(): void { if (!this.busy()) { this.detalle.set(null); this.error.set(''); } }

  bloqueado(p: Permiso): boolean { return !this.editable() || !!p.bloqueo; }

  cambiarPermiso(p: Permiso): void {
    if (this.bloqueado(p)) return;
    const nuevos = new Set(this.seleccionados());
    if (nuevos.has(p.codigo)) nuevos.delete(p.codigo); else nuevos.add(p.codigo);
    this.seleccionados.set(nuevos); this.error.set('');
  }

  /** Estado del grupo: todos, algunos o ninguno de sus permisos editables marcados. */
  estadoGrupo(items: Permiso[]): 'todos' | 'algunos' | 'ninguno' {
    const editables = items.filter(p => !p.bloqueo);
    const marcados = editables.filter(p => this.seleccionados().has(p.codigo)).length;
    return marcados === 0 ? 'ninguno' : marcados === editables.length ? 'todos' : 'algunos';
  }

  editablesDe(items: Permiso[]): number { return items.filter(p => !p.bloqueo).length; }
  marcadosDe(items: Permiso[]): number { return items.filter(p => this.seleccionados().has(p.codigo)).length; }

  alternarGrupo(items: Permiso[]): void {
    if (!this.editable()) return;
    const marcar = this.estadoGrupo(items) !== 'todos';
    const nuevos = new Set(this.seleccionados());
    for (const p of items.filter(x => !x.bloqueo)) { if (marcar) nuevos.add(p.codigo); else nuevos.delete(p.codigo); }
    this.seleccionados.set(nuevos);
  }

  descartar(): void { const d = this.detalle(); if (d) this.aplicar(d); }

  guardar(): void {
    const d = this.detalle();
    if (!d || !this.editable() || !this.cambios() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    this.http.put<Detalle>(`/api/v1/roles/${d.rol.codigo}/permisos`, { codigos: [...this.seleccionados()] }).subscribe({
      next: nuevo => { this.aplicar(nuevo); this.busy.set(false); this.mostrarAviso(`Permisos de ${nuevo.rol.nombre} actualizados.`); this.cargar(); },
      error: err => { this.error.set(apiError(err)); this.busy.set(false); }
    });
  }

  eliminarRol(rol: Rol): void {
    if (this.busy() || rol.base || rol.trabajadores > 0) return;
    if (!this.confirmarEliminar()) { this.confirmarEliminar.set(true); return; }
    this.busy.set(true); this.error.set('');
    this.http.delete(`/api/v1/roles/${rol.codigo}`).subscribe({
      next: () => { this.busy.set(false); this.detalle.set(null); this.mostrarAviso(`Rol ${rol.nombre} eliminado.`); this.cargar(); },
      error: err => { this.busy.set(false); this.confirmarEliminar.set(false); this.error.set(apiError(err)); }
    });
  }

  // ---------- Crear / editar rol ----------

  abrirNuevo(): void {
    this.rolEditado.set(null); this.formRol = { codigo: '', nombre: '', descripcion: '', estado: 'ACTIVO' };
    this.errorRol.set(''); this.formularioAbierto.set(true);
  }

  abrirEditar(rol: Rol): void {
    this.rolEditado.set(rol);
    this.formRol = { codigo: rol.codigo, nombre: rol.nombre, descripcion: rol.descripcion ?? '', estado: rol.estado };
    this.errorRol.set(''); this.formularioAbierto.set(true);
  }

  cerrarFormulario(): void { if (!this.busy()) this.formularioAbierto.set(false); }

  guardarRol(): void {
    if (this.busy()) return;
    const actual = this.rolEditado();
    const codigo = this.formRol.codigo.trim().toUpperCase();
    if (!actual && !/^[A-Z][A-Z0-9_]{2,49}$/.test(codigo)) {
      this.errorRol.set('El código debe empezar con una letra y tener entre 3 y 50 letras, números o guiones bajos.'); return;
    }
    if (!this.formRol.nombre.trim()) { this.errorRol.set('Ingresa un nombre para el rol.'); return; }
    this.busy.set(true); this.errorRol.set('');
    const datos = { nombre: this.formRol.nombre.trim(), descripcion: this.formRol.descripcion.trim() };
    const solicitud = actual
      ? this.http.put<Rol>(`/api/v1/roles/${actual.codigo}`, { ...datos, estado: this.formRol.estado })
      : this.http.post<Rol>('/api/v1/roles', { codigo, ...datos });
    solicitud.subscribe({
      next: rol => {
        this.busy.set(false); this.formularioAbierto.set(false); this.cargar();
        this.mostrarAviso(actual ? `Rol ${rol.nombre} actualizado.` : `Rol ${rol.nombre} creado. Ahora asígnale sus permisos.`);
        if (actual && this.detalle()) this.abrir(rol);
        if (!actual) this.abrir(rol);
      },
      error: err => { this.busy.set(false); this.errorRol.set(apiError(err)); }
    });
  }
}

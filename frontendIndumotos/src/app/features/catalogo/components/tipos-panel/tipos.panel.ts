import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideCheck, LucideDynamicIcon, LucidePencil, LucidePlus, LucideTags } from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import { ICONOS_TIPO, TipoMoto, iconoTipo } from '../../models/catalogo.model';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

interface FormTipo { id: number | null; nombre: string; icono: string; orden: number; activo: boolean; }

/** Mantenimiento de la tabla de tipos de moto (Lineal, Scooter, Todo terreno…). */
@Component({
  selector: 'app-tipos-panel',
  imports: [FormsModule, ModalComponent, LucideDynamicIcon, LucideCheck, LucidePencil, LucidePlus, LucideTags],
  templateUrl: './tipos.panel.html',
  styleUrl: './tipos.panel.css'
})
export class TiposPanel {
  private readonly http = inject(HttpClient);

  readonly tipos = input<TipoMoto[]>([]);
  readonly cargando = input(false);
  readonly cambiado = output<string>();

  readonly iconos = ICONOS_TIPO;
  readonly iconoTipo = iconoTipo;
  readonly iconoModal = LucideTags;

  readonly form = signal<FormTipo | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly ordenados = computed(() => [...this.tipos()].sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre)));

  nuevo(): void {
    const siguiente = Math.max(0, ...this.tipos().map(t => t.orden)) + 10;
    this.error.set(''); this.form.set({ id: null, nombre: '', icono: 'bike', orden: Math.min(siguiente, 999), activo: true });
  }

  editar(t: TipoMoto): void { this.error.set(''); this.form.set({ id: t.id, nombre: t.nombre, icono: t.icono, orden: t.orden, activo: t.activo }); }

  cerrar(): void { if (!this.busy()) this.form.set(null); }

  elegirIcono(id: string): void { this.form.update(f => f ? { ...f, icono: id } : f); }

  guardar(): void {
    const f = this.form(); if (!f || this.busy()) return;
    const nombre = f.nombre.trim();
    if (nombre.length < 2) { this.error.set('Escribe un nombre de al menos 2 caracteres.'); return; }
    const cuerpo = { nombre, icono: f.icono, orden: Number(f.orden) || 0, activo: f.activo };
    const peticion = f.id
      ? this.http.put<TipoMoto>(`/api/v1/catalogo-tipos/${f.id}`, cuerpo)
      : this.http.post<TipoMoto>('/api/v1/catalogo-tipos', cuerpo);
    this.busy.set(true); this.error.set('');
    peticion.subscribe({
      next: t => { this.busy.set(false); this.form.set(null); this.cambiado.emit(f.id ? `Tipo «${t.nombre}» actualizado.` : `Tipo «${t.nombre}» creado.`); },
      error: e => { this.busy.set(false); this.error.set(apiError(e)); }
    });
  }
}

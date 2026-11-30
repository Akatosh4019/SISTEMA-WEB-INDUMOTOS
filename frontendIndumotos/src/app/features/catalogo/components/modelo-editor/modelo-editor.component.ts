import { HttpClient } from '@angular/common/http';
import { Component, OnDestroy, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable, concat, toArray } from 'rxjs';
import {
  LucideBike, LucideCheck, LucideChevronLeft, LucideChevronRight, LucideDynamicIcon, LucideFileText,
  LucideImagePlus, LucideImages, LucideInfo, LucidePalette, LucideSettings2, LucideStar, LucideTrash2
} from '@lucide/angular';
import { apiError } from '../../../../core/http/api-error';
import {
  FichaTecnica, FotoModelo, MAX_FOTOS, MOTORIZACIONES, ModeloDetalle, Motorizacion, TipoMoto, fichaVacia, iconoTipo
} from '../../models/catalogo.model';
import { ModalComponent } from '../../../../shared/components/modal/modal.component';

type Seccion = 'datos' | 'ficha' | 'colores';

/** Editor de un modelo del catálogo: datos generales, ficha técnica, colores y galería. */
@Component({
  selector: 'app-modelo-editor',
  imports: [FormsModule, ModalComponent, LucideDynamicIcon, LucideCheck, LucideChevronLeft, LucideChevronRight,
    LucideFileText, LucideImagePlus, LucideImages, LucideInfo, LucidePalette, LucideSettings2, LucideStar,
    LucideTrash2],
  templateUrl: './modelo-editor.component.html',
  styleUrl: './modelo-editor.component.css'
})
export class ModeloEditorComponent implements OnDestroy {
  private readonly http = inject(HttpClient);

  readonly id = input.required<number>();
  readonly tipos = input<TipoMoto[]>([]);
  readonly cerrar = output<void>();
  readonly guardado = output<string>();

  readonly icono = LucideBike;
  readonly motorizaciones = MOTORIZACIONES;
  readonly iconoTipo = iconoTipo;
  readonly maxFotos = MAX_FOTOS;

  readonly detalle = signal<ModeloDetalle | null>(null);
  readonly seccion = signal<Seccion>('datos');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly portadaUrl = signal<string | null>(null);
  readonly fotoUrls = signal<Record<number, string>>({});
  readonly confirmarBorrado = signal<number | null>(null);
  readonly colorGuardado = signal<string | null>(null);

  readonly tiposActivos = computed(() => this.tipos().filter(t => t.activo || t.id === this.ficha.idTipo));
  readonly titulo = computed(() => this.detalle() ? `${this.detalle()!.marca} ${this.detalle()!.modelo}` : 'Cargando modelo…');

  descripcion = '';
  activo = true;
  quitarPortada = false;
  nuevaPortada: File | null = null;
  nuevaPortadaUrl: string | null = null;
  ficha: FichaTecnica = fichaVacia();
  colorFoto = '';
  hex: Record<string, string> = {};

  constructor() {
    effect(() => { const id = this.id(); untracked(() => this.cargar(id)); });
  }

  ngOnDestroy(): void { this.liberarUrls(); }

  private cargar(id: number): void {
    this.liberarUrls();
    this.error.set(''); this.detalle.set(null);
    this.http.get<ModeloDetalle>(`/api/v1/catalogo-modelos/${id}`).subscribe({
      next: d => this.aplicar(d),
      error: e => this.error.set(apiError(e))
    });
  }

  private aplicar(d: ModeloDetalle): void {
    this.detalle.set(d);
    this.descripcion = d.descripcion ?? ''; this.activo = d.activo;
    this.quitarPortada = false; this.nuevaPortada = null; this.limpiarNuevaPortada();
    this.ficha = { ...fichaVacia(), ...d.ficha };
    this.hex = Object.fromEntries(d.colores.map(c => [c.nombre, c.colorHex ?? '']));
    if (d.tienePortada && !this.portadaUrl()) this.http.get(`/api/v1/catalogo-modelos/${d.id}/imagen`, { responseType: 'blob' })
      .subscribe({ next: b => this.portadaUrl.set(URL.createObjectURL(b)), error: () => {} });
    for (const f of d.fotos) if (!this.fotoUrls()[f.id]) this.cargarFoto(d.id, f.id);
  }

  private cargarFoto(idModelo: number, idFoto: number): void {
    this.http.get(`/api/v1/catalogo-modelos/${idModelo}/fotos/${idFoto}`, { responseType: 'blob' }).subscribe({
      next: b => this.fotoUrls.update(u => ({ ...u, [idFoto]: URL.createObjectURL(b) })), error: () => {}
    });
  }

  private liberarUrls(): void {
    const p = this.portadaUrl(); if (p) URL.revokeObjectURL(p);
    Object.values(this.fotoUrls()).forEach(u => URL.revokeObjectURL(u));
    this.portadaUrl.set(null); this.fotoUrls.set({}); this.limpiarNuevaPortada();
  }

  private limpiarNuevaPortada(): void {
    if (this.nuevaPortadaUrl) URL.revokeObjectURL(this.nuevaPortadaUrl);
    this.nuevaPortadaUrl = null;
  }

  // ---------- Datos y ficha ----------

  elegirMotorizacion(m: Motorizacion): void { this.ficha = { ...this.ficha, motorizacion: m }; }

  elegirPortada(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null; input.value = '';
    if (!archivo) return;
    if (!['image/jpeg', 'image/png'].includes(archivo.type) || archivo.size > 3 * 1024 * 1024) {
      this.error.set('Usa una imagen JPG o PNG de hasta 3 MB.'); return;
    }
    this.error.set(''); this.limpiarNuevaPortada();
    this.nuevaPortada = archivo; this.quitarPortada = false;
    this.nuevaPortadaUrl = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(archivo) : null;
  }

  descartarPortada(): void { this.nuevaPortada = null; this.limpiarNuevaPortada(); }

  /** Deja solo los campos que aplican a la motorización elegida (el backend rechaza mezclarlos). */
  fichaParaGuardar(): FichaTecnica {
    const f = { ...this.ficha };
    const vacio = (v: unknown) => v === '' || v === undefined ? null : v;
    for (const k of Object.keys(f) as (keyof FichaTecnica)[]) (f as Record<string, unknown>)[k] = vacio(f[k]);
    if (f.motorizacion === 'ELECTRICA') { f.cilindradaCc = null; f.rendimientoKmGal = null; }
    if (f.motorizacion === 'COMBUSTION') { f.potenciaW = null; f.autonomiaKm = null; f.bateria = null; f.tiempoCargaH = null; }
    f.destacado = !!this.ficha.destacado; f.orden = Number(this.ficha.orden) || 0;
    return f;
  }

  guardar(): void {
    const d = this.detalle(); if (!d || this.busy()) return;
    const datos = new FormData();
    datos.append('descripcion', this.descripcion.trim());
    datos.append('activo', String(this.activo));
    datos.append('quitarImagen', String(this.quitarPortada && !this.nuevaPortada));
    if (this.nuevaPortada) datos.append('imagen', this.nuevaPortada, this.nuevaPortada.name);
    this.busy.set(true); this.error.set('');
    const pasos: Observable<unknown>[] = [
      this.http.put(`/api/v1/catalogo-modelos/${d.id}`, datos),
      this.http.put(`/api/v1/catalogo-modelos/${d.id}/ficha`, this.fichaParaGuardar())
    ];
    concat(...pasos).pipe(toArray()).subscribe({
      next: () => { this.busy.set(false); this.guardado.emit(`${d.marca} ${d.modelo} actualizado.`); this.cerrar.emit(); },
      error: e => { this.busy.set(false); this.error.set(apiError(e)); }
    });
  }

  // ---------- Colores ----------

  readonly cambiandoEstadoColor = signal<number | null>(null);

  cambiarEstadoColor(id: number, activo: boolean): void {
    if (this.cambiandoEstadoColor() !== null) return;
    this.cambiandoEstadoColor.set(id);
    this.error.set('');
    this.http.put<{ activo: boolean }>(`/api/v1/catalogo-motocicletas/${id}/estado`, { activo }).subscribe({
      next: cambio => {
        this.detalle.update(d => d ? {
          ...d, colores: d.colores.map(color => color.id === id ? { ...color, activo: cambio.activo } : color)
        } : d);
        this.cambiandoEstadoColor.set(null);
      },
      error: err => { this.error.set(apiError(err)); this.cambiandoEstadoColor.set(null); }
    });
  }

  guardarColor(color: string, valor: string): void {
    const d = this.detalle(); if (!d) return;
    this.hex[color] = valor;
    this.http.put<ModeloDetalle>(`/api/v1/catalogo-modelos/${d.id}/colores`, { color, colorHex: valor || null }).subscribe({
      next: r => { this.detalle.update(x => x ? { ...x, colores: r.colores } : x); this.colorGuardado.set(color);
        setTimeout(() => { if (this.colorGuardado() === color) this.colorGuardado.set(null); }, 1600); },
      error: e => this.error.set(apiError(e))
    });
  }

  // ---------- Fotos ----------

  subirFoto(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0] ?? null; input.value = '';
    const d = this.detalle(); if (!archivo || !d) return;
    if (!['image/jpeg', 'image/png'].includes(archivo.type) || archivo.size > 3 * 1024 * 1024) {
      this.error.set('Usa una imagen JPG o PNG de hasta 3 MB.'); return;
    }
    const datos = new FormData(); datos.append('imagen', archivo, archivo.name);
    if (this.colorFoto) datos.append('color', this.colorFoto);
    this.busy.set(true); this.error.set('');
    this.http.post<FotoModelo>(`/api/v1/catalogo-modelos/${d.id}/fotos`, datos).subscribe({
      next: f => { this.busy.set(false); this.detalle.update(x => x ? { ...x, fotos: [...x.fotos, f] } : x);
        this.fotoUrls.update(u => ({ ...u, [f.id]: typeof URL.createObjectURL === 'function' ? URL.createObjectURL(archivo) : '' })); },
      error: e => { this.busy.set(false); this.error.set(apiError(e)); }
    });
  }

  moverFoto(indice: number, paso: number): void {
    const d = this.detalle(); if (!d) return;
    const ids = d.fotos.map(f => f.id); const destino = indice + paso;
    if (destino < 0 || destino >= ids.length) return;
    [ids[indice], ids[destino]] = [ids[destino], ids[indice]];
    this.http.put<FotoModelo[]>(`/api/v1/catalogo-modelos/${d.id}/fotos/orden`, { ids }).subscribe({
      next: fotos => this.detalle.update(x => x ? { ...x, fotos } : x), error: e => this.error.set(apiError(e))
    });
  }

  eliminarFoto(foto: FotoModelo): void {
    const d = this.detalle(); if (!d) return;
    if (this.confirmarBorrado() !== foto.id) { this.confirmarBorrado.set(foto.id); return; }
    this.confirmarBorrado.set(null);
    this.http.delete(`/api/v1/catalogo-modelos/${d.id}/fotos/${foto.id}`).subscribe({
      next: () => { const url = this.fotoUrls()[foto.id]; if (url) URL.revokeObjectURL(url);
        this.detalle.update(x => x ? { ...x, fotos: x.fotos.filter(f => f.id !== foto.id) } : x); },
      error: e => this.error.set(apiError(e))
    });
  }

  cerrarEditor(): void { if (!this.busy()) this.cerrar.emit(); }
}

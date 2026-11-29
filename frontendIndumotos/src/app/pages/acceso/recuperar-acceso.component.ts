import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowLeft, LucideCircleCheck, LucideCircleHelp, LucideEye, LucideEyeOff, LucideMailCheck } from '@lucide/angular';
import { cumpleComposicion } from '../../core/clave';

type Paso = 'pedir' | 'enviado' | 'codigo' | 'listo';

/**
 * "¿Olvidaste tu contraseña?" en la pantalla de acceso.
 * - Trabajadores: envían usuario y documento; Administración aprueba y les entrega el acceso.
 * - Administración (o un trabajador ya aprobado con correo): escribe el código que llegó a su correo y crea su contraseña.
 * Las respuestas son iguales exista o no la cuenta.
 */
@Component({
  selector: 'app-recuperar-acceso',
  imports: [FormsModule, LucideArrowLeft, LucideCircleCheck, LucideCircleHelp, LucideEye, LucideEyeOff, LucideMailCheck],
  template: `
  <section class="recuperar" id="ayudaClave" aria-labelledby="recuperarTitulo">
    <button type="button" class="volver" (click)="cerrar.emit()"><svg lucideArrowLeft [size]="16"></svg> Volver al acceso</button>

    @switch (paso()) {
      @case ('pedir') {
        <h3 id="recuperarTitulo"><svg lucideCircleHelp [size]="20"></svg> Recupera tu acceso</h3>
        <p class="texto">Escribe tu usuario y tu DNI. Tu solicitud llegará a Administración; cuando la apruebe, te entregará una
          contraseña temporal{{ correo() ? ' o te llegará un código a tu correo' : '' }}. Al ingresar, el sistema te pedirá crear una nueva.</p>
        <p class="nota">Si eres administrador, {{ correo() ? 'escribe solo tu usuario o correo: te enviaremos un código.' : 'comunícate con soporte técnico.' }}</p>
        <form (ngSubmit)="solicitar()" novalidate>
          <label for="recUsuario">Usuario{{ correo() ? ' o correo' : '' }}</label>
          <input id="recUsuario" name="recUsuario" class="input" [(ngModel)]="usuarioTexto" autocomplete="username" autocapitalize="none" maxlength="160" />
          <label for="recDocumento">DNI o documento <span class="opcional">(trabajadores)</span></label>
          <input id="recDocumento" name="recDocumento" class="input" [(ngModel)]="documento" inputmode="numeric" maxlength="20" autocomplete="off" />
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button type="submit" class="principal" [disabled]="ocupado()">{{ ocupado() ? 'Enviando…' : 'Enviar solicitud' }}</button>
        </form>
        @if (correo()) { <button type="button" class="enlace" (click)="irACodigo()">Ya tengo un código</button> }
      }
      @case ('enviado') {
        <h3 id="recuperarTitulo"><svg lucideMailCheck [size]="20"></svg> Solicitud enviada</h3>
        <p class="texto" role="status">{{ mensaje() }}</p>
        <p class="nota">El código o la aprobación pueden tardar unos minutos. Revisa también tu carpeta de correo no deseado.</p>
        @if (correo()) { <button type="button" class="principal" (click)="irACodigo()">Ya tengo un código</button> }
      }
      @case ('codigo') {
        <h3 id="recuperarTitulo"><svg lucideMailCheck [size]="20"></svg> Crea tu nueva contraseña</h3>
        <p class="texto">Escribe el código de 6 dígitos que llegó a tu correo. Vence en 15 minutos.</p>
        <form (ngSubmit)="confirmar()" novalidate>
          <label for="codUsuario">Usuario o correo</label>
          <input id="codUsuario" name="codUsuario" class="input" [(ngModel)]="usuarioTexto" autocomplete="username" autocapitalize="none" maxlength="160" />
          <label for="codCodigo">Código</label>
          <input id="codCodigo" name="codCodigo" class="input codigo" [(ngModel)]="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123 456" />
          <label for="codClave">Contraseña nueva</label>
          <div class="clave">
            <input id="codClave" name="codClave" class="input" [type]="verClave() ? 'text' : 'password'" [(ngModel)]="claveNueva" autocomplete="new-password" maxlength="100" />
            <button type="button" (click)="verClave.set(!verClave())" [attr.aria-label]="verClave() ? 'Ocultar contraseña' : 'Mostrar contraseña'">
              @if (verClave()) { <svg lucideEyeOff [size]="18"></svg> } @else { <svg lucideEye [size]="18"></svg> }</button>
          </div>
          <label for="codConfirmar">Repite la contraseña nueva</label>
          <input id="codConfirmar" name="codConfirmar" class="input" [type]="verClave() ? 'text' : 'password'" [(ngModel)]="claveConfirmar" autocomplete="new-password" maxlength="100" />
          <small class="nota">De 12 a 100 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios.</small>
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button type="submit" class="principal" [disabled]="ocupado()">{{ ocupado() ? 'Guardando…' : 'Guardar contraseña' }}</button>
        </form>
      }
      @case ('listo') {
        <h3 id="recuperarTitulo"><svg lucideCircleCheck [size]="20"></svg> Contraseña actualizada</h3>
        <p class="texto" role="status">Ya puedes ingresar con tu nueva contraseña. Por seguridad, se cerraron tus sesiones abiertas.</p>
        <button type="button" class="principal" (click)="cerrar.emit()">Ir al acceso</button>
      }
    }
  </section>`,
  styleUrl: './recuperar-acceso.component.css'
})
export class RecuperarAccesoComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly usuario = input('');
  readonly cerrar = output<void>();
  readonly paso = signal<Paso>('pedir');
  readonly correo = signal(false);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly verClave = signal(false);
  usuarioTexto = '';
  documento = '';
  codigo = '';
  claveNueva = '';
  claveConfirmar = '';

  ngOnInit(): void {
    this.usuarioTexto = this.usuario();
    this.http.get<{ correo: boolean }>('/api/v1/auth/recuperacion/disponible').subscribe({
      next: r => this.correo.set(!!r.correo), error: () => this.correo.set(false)
    });
  }

  irACodigo(): void { this.error.set(''); this.paso.set('codigo'); }

  solicitar(): void {
    this.error.set('');
    if (!this.usuarioTexto.trim()) { this.error.set('Escribe tu usuario.'); return; }
    this.ocupado.set(true);
    this.http.post<{ mensaje: string }>('/api/v1/auth/recuperacion/solicitar',
      { usuario: this.usuarioTexto.trim(), documento: this.documento.trim() || null }).subscribe({
      next: r => { this.ocupado.set(false); this.mensaje.set(r.mensaje); this.paso.set('enviado'); },
      error: e => { this.ocupado.set(false); this.error.set(this.mensajeError(e)); }
    });
  }

  confirmar(): void {
    this.error.set('');
    const codigo = this.codigo.replace(/\s/g, '');
    if (!this.usuarioTexto.trim()) { this.error.set('Escribe tu usuario o correo.'); return; }
    if (!/^[0-9]{6}$/.test(codigo)) { this.error.set('El código tiene 6 dígitos.'); return; }
    if (!cumpleComposicion(this.claveNueva)) {
      this.error.set('La contraseña nueva debe tener de 12 a 100 caracteres, con mayúscula, minúscula, número y símbolo, sin espacios.'); return;
    }
    if (this.claveNueva !== this.claveConfirmar) { this.error.set('Las contraseñas no coinciden.'); return; }
    this.ocupado.set(true);
    this.http.post('/api/v1/auth/recuperacion/confirmar',
      { usuario: this.usuarioTexto.trim(), codigo, claveNueva: this.claveNueva }).subscribe({
      next: () => { this.ocupado.set(false); this.claveNueva = this.claveConfirmar = this.codigo = ''; this.paso.set('listo'); },
      error: e => { this.ocupado.set(false); this.error.set(this.mensajeError(e)); }
    });
  }

  private mensajeError(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 0) return 'No hay conexión con el servidor. Revisa tu internet o avisa a soporte técnico.';
      const texto = (e.error as { error?: string } | null)?.error;
      if (texto) return texto;
    }
    return 'No se pudo completar. Inténtalo de nuevo.';
  }
}

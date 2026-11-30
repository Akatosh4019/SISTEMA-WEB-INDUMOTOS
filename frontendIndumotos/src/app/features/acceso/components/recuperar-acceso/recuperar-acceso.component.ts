import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideArrowLeft, LucideCircleCheck, LucideCircleHelp } from '@lucide/angular';
import { RecuperarAccesoApi } from '../../data/recuperar-acceso.api';
import { Paso } from '../../models/recuperar-acceso.model';


/**
 * "¿Olvidaste tu contraseña?" en la pantalla de acceso.
 * La persona envía su usuario y su documento; Administración aprueba la solicitud en Trabajadores y le entrega
 * una contraseña temporal en persona, que deberá cambiar al ingresar. No se envían correos.
 * La respuesta es la misma exista o no la cuenta.
 */
@Component({
  selector: 'app-recuperar-acceso',
  imports: [FormsModule, LucideArrowLeft, LucideCircleCheck, LucideCircleHelp],
  template: `
  <section class="recuperar" id="ayudaClave" aria-labelledby="recuperarTitulo">
    <button type="button" class="volver" (click)="cerrar.emit()"><svg lucideArrowLeft [size]="16"></svg> Volver al acceso</button>

    @switch (paso()) {
      @case ('pedir') {
        <h3 id="recuperarTitulo"><svg lucideCircleHelp [size]="20"></svg> Recupera tu acceso</h3>
        <p class="texto">Escribe tu usuario y tu DNI. Tu solicitud llegará a Administración; cuando la apruebe, te entregará una
          contraseña temporal. Al ingresar, el sistema te pedirá crear una nueva.</p>
        <form (ngSubmit)="solicitar()" novalidate>
          <label for="recUsuario">Usuario</label>
          <input id="recUsuario" name="recUsuario" class="input" [(ngModel)]="usuarioTexto" autocomplete="username" autocapitalize="none" maxlength="160" />
          <label for="recDocumento">DNI o documento</label>
          <input id="recDocumento" name="recDocumento" class="input" [(ngModel)]="documento" inputmode="numeric" maxlength="20" autocomplete="off" />
          @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
          <button type="submit" class="principal" [disabled]="ocupado()">{{ ocupado() ? 'Enviando…' : 'Enviar solicitud' }}</button>
        </form>
        <p class="nota">Si eres el administrador y no puedes ingresar, comunícate con soporte técnico.</p>
      }
      @case ('enviado') {
        <h3 id="recuperarTitulo"><svg lucideCircleCheck [size]="20"></svg> Solicitud enviada</h3>
        <p class="texto" role="status">{{ mensaje() }}</p>
        <p class="nota">Acércate a Administración para recibir tu contraseña temporal. La solicitud vence en 24 horas.</p>
        <button type="button" class="principal" (click)="cerrar.emit()">Volver al acceso</button>
      }
    }
  </section>`,
  styleUrl: './recuperar-acceso.component.css'
})
export class RecuperarAccesoComponent implements OnInit {
  private readonly api = inject(RecuperarAccesoApi);
  readonly usuario = input('');
  readonly cerrar = output<void>();
  readonly paso = signal<Paso>('pedir');
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');
  usuarioTexto = '';
  documento = '';

  ngOnInit(): void { this.usuarioTexto = this.usuario(); }

  solicitar(): void {
    this.error.set('');
    if (!this.usuarioTexto.trim()) { this.error.set('Escribe tu usuario.'); return; }
    if (!this.documento.trim()) { this.error.set('Escribe tu DNI o documento.'); return; }
    this.ocupado.set(true);
    this.api.solicitar(this.usuarioTexto.trim(), this.documento.trim()).subscribe({
      next: r => { this.ocupado.set(false); this.mensaje.set(r.mensaje); this.paso.set('enviado'); },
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

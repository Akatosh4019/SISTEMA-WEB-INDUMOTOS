import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ComercialService, MotoComercial, nombreEstado } from '../core/comercial.service';
import { apiError } from '../core/api-error';
@Component({selector:'app-iniciar-venta',imports:[RouterLink],template: `
<header class="heading"><span class="eyebrow">FACTURACIÓN</span><h1>Iniciar venta</h1><p>Revisa la motocicleta seleccionada antes de continuar con los datos del comprador.</p></header>
@if(error()){<p class="error" role="alert">{{error()}}</p>}
@if(moto();as m){<section class="panel"><h2>{{m.marca}} {{m.modelo}}</h2><dl class="datos-venta"><dt>Marca</dt><dd>{{m.marca}}</dd><dt>Modelo</dt><dd>{{m.modelo}}</dd><dt>Color</dt><dd>{{m.color}}</dd><dt>Chasis completo</dt><dd>{{m.chasis}}</dd><dt>Número de motor</dt><dd>{{m.numeroMotor}}</dd><dt>DUA</dt><dd>{{m.dua}}</dd><dt>Ítem</dt><dd>{{m.itemDua}}</dd><dt>Ubicación</dt><dd>{{m.ubicacion||'Sin confirmar'}}</dd><dt>Preparación</dt><dd>{{nombre(m.preparacion)}}</dd><dt>Disponibilidad</dt><dd>{{nombre(m.disponibilidad)}}</dd></dl><p class="notice">Abrir esta pantalla no reserva la moto ni registra una venta o un pago.</p>@if(!m.puedeSolicitar){<p class="error">La unidad no está disponible para continuar una venta. {{m.motivo}}</p>}<a class="button secondary" routerLink="/app/buscar-motos" [queryParams]="{marca:m.marca,modelo:m.modelo,color:m.color,chasis:m.chasis}">Volver a verificar esta moto</a></section>}
@else{<section class="panel"><h2>Selecciona una motocicleta</h2><p>Busca la unidad, revisa su detalle y elige Iniciar venta.</p><a class="button primary" routerLink="/app/buscar-motos">Buscar motos</a></section>}
`,styleUrl:'./comercial.page.css'})
export class IniciarVentaPage {
 private readonly api=inject(ComercialService);private readonly route=inject(ActivatedRoute);private readonly destroy=inject(DestroyRef);
 readonly moto=signal<MotoComercial|null>(null);readonly error=signal('');readonly nombre=nombreEstado;
 constructor(){this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(q=>{this.moto.set(null);this.error.set('');const id=Number(q.get('moto'));if(!Number.isSafeInteger(id)||id<=0)return;this.api.moto(id).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:m=>this.moto.set(m),error:e=>this.error.set(apiError(e))});});}
}

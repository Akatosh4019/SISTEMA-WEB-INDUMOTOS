import { Component, effect, inject, input, signal } from '@angular/core';
import { ComercialService } from '../../data/comercial.api';
@Component({selector:'app-foto-moto',host:{'[class.compact]':'compact()'},template:`@if(url()){<img [src]="url()" [alt]="'Foto de referencia de '+nombre()" />}@else{<div class="sin-foto"><svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="14" cy="34" r="10"/><circle cx="50" cy="34" r="10"/><path d="m14 34 12-21h14l10 21M20 24h21M26 13l9 21H14m25-21-3-8h-8"/></svg><span>Foto no disponible</span></div>}`,
 styles:[`:host{display:block;height:100%;min-height:160px;background:transparent;border-radius:12px;overflow:hidden}img{display:block;width:100%;height:100%;min-height:160px;object-fit:contain;background:transparent;padding:2px;box-sizing:border-box}.sin-foto{min-height:160px;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:var(--im-text-muted);font-size:12px}.sin-foto svg{width:85px;fill:none;stroke:var(--im-navy-700);stroke-width:2;opacity:.6}:host(.compact){min-height:0}:host(.compact) img{min-height:0}:host(.compact) .sin-foto{min-height:0;gap:4px;font-size:10px}:host(.compact) .sin-foto svg{width:55px}`]})
export class FotoMotoComponent {
 readonly compact=input(false);
 readonly motoId=input.required<number>();readonly nombre=input('motocicleta');readonly url=signal('');private readonly api=inject(ComercialService);
 constructor(){effect(onCleanup=>{const id=this.motoId();this.url.set('');let recurso='';const sub=this.api.foto(id).subscribe({next:b=>{if(!b||b.size===0){this.url.set('');return;}recurso=URL.createObjectURL(b);this.url.set(recurso);},error:()=>this.url.set('')});onCleanup(()=>{sub.unsubscribe();if(recurso)URL.revokeObjectURL(recurso);});});}
}

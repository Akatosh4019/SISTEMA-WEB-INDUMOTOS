import { Component, ElementRef, Input, ViewChild, forwardRef, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let siguienteId = 0;
@Component({
  selector: 'app-opcion-buscable',
  providers: [{provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => OpcionBuscableComponent), multi: true}],
  template: `
    <label [for]="id">{{label}}</label>
    <div class="campo">
      <input #entrada [id]="id" role="combobox" autocomplete="off" maxlength="120" [attr.aria-invalid]="error ? true : null" [attr.aria-describedby]="error ? id+'-error' : null" [disabled]="disabled"
        [value]="texto" [placeholder]="placeholder" [attr.aria-expanded]="abierto()"
        [attr.aria-controls]="id+'-lista'" [attr.aria-activedescendant]="abierto()&&indice>=0?id+'-'+indice:null"
        aria-autocomplete="list" (focus)="abrir()" (input)="escribir($event)" (keydown)="tecla($event)" (blur)="salir()" />
      <button type="button" tabindex="-1" [disabled]="disabled" [attr.aria-label]="'Mostrar opciones de '+label"
        (mousedown)="$event.preventDefault()" (click)="alternar()">⌄</button>
    </div>
    @if(error){<small class="error" [id]="id+'-error'">{{error}}</small>}
    @if(abierto()){
      <div class="opciones" role="listbox" [id]="id+'-lista'" [attr.aria-label]="label">
        @for(opcion of filtradas(); track opcion; let i=$index){
          <div role="option" [id]="id+'-'+i" [attr.aria-selected]="indice===i" [class.activa]="indice===i"
            (mousedown)="$event.preventDefault()" (click)="elegir(opcion)">{{opcion}}</div>
        } @empty {<p>{{allowCustom?'Puedes conservar el texto escrito.':'No hay coincidencias. Elige una opción de la lista.'}}</p>}
      </div>
    }
  `,
  styles: [`:host{display:block;position:relative;min-width:0}label{display:block;margin-bottom:7px;color:var(--im-text-secondary);font-size:13px;font-weight:700}.campo{position:relative}input{width:100%;box-sizing:border-box;height:46px;border:1px solid var(--im-border);border-radius:9px;background:var(--im-card);color:var(--im-ink);font:inherit;font-size:14px;padding:10px 40px 10px 12px}input:focus{outline:2px solid var(--im-navy-700);outline-offset:1px}button{position:absolute;right:4px;top:4px;width:36px;height:38px;border:0;background:transparent;color:var(--im-navy-700);font-size:22px;cursor:pointer}.opciones{position:absolute;left:0;right:0;top:100%;z-index:30;background:var(--im-card);border:1px solid var(--im-border);border-radius:9px;box-shadow:0 10px 28px #0003;max-height:230px;overflow:auto;margin-top:4px;padding:5px}.opciones [role=option]{padding:10px;border-radius:6px;font-size:14px;cursor:pointer;overflow-wrap:anywhere}.opciones [role=option]:hover,.opciones .activa{background:var(--im-navy-50);color:var(--im-navy-700)}.opciones p{font-size:12px;padding:8px;color:var(--im-muted)}input:disabled{opacity:.6}.error{display:block;margin-top:6px;color:var(--im-danger);font-size:12px}input[aria-invalid=true]{border-color:var(--im-danger)}`]
})
export class OpcionBuscableComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() error = '';
  @Input() placeholder = 'Escribe o elige una opción';
  @Input() options: string[] = [];
  @Input() allowCustom = true;
  @ViewChild('entrada') entrada?: ElementRef<HTMLInputElement>;
  readonly id = 'opcion-buscable-'+(++siguienteId);
  readonly abierto = signal(false);
  texto = ''; disabled = false; indice = -1; private filtrando = false;
  private cambio: (valor:string)=>void = () => {};
  private tocado: ()=>void = () => {};
  writeValue(valor:string|null){this.texto=valor??'';}
  registerOnChange(fn:(valor:string)=>void){this.cambio=fn;}
  registerOnTouched(fn:()=>void){this.tocado=fn;}
  setDisabledState(valor:boolean){this.disabled=valor;}
  private normalizar(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();}
  filtradas(){const filtro=this.filtrando?this.normalizar(this.texto):'';return this.options.filter(o=>this.normalizar(o).includes(filtro));}
  abrir(){this.filtrando=false;this.indice=-1;this.abierto.set(true);}
  alternar(){if(this.abierto()){this.abierto.set(false);}else{this.entrada?.nativeElement.focus();this.abrir();}}
  escribir(event:Event){this.texto=(event.target as HTMLInputElement).value;this.filtrando=true;this.indice=-1;this.abierto.set(true);this.cambio(this.allowCustom?this.texto:'');}
  elegir(valor:string){this.texto=valor;this.cambio(valor);this.tocado();this.abierto.set(false);this.indice=-1;}
  salir(){if(!this.allowCustom){const coincidencia=this.options.find(o=>this.normalizar(o)===this.normalizar(this.texto));this.texto=coincidencia??'';this.cambio(this.texto);}this.abierto.set(false);this.tocado();}
  tecla(event:KeyboardEvent){
    if(event.key==='Escape'){this.abierto.set(false);return;}
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();if(!this.abierto())this.abrir();const opciones=this.filtradas();if(!opciones.length)return;
      this.indice=event.key==='ArrowDown'?Math.min(this.indice+1,opciones.length-1):Math.max(this.indice-1,0);return;
    }
    if(event.key==='Enter'&&this.abierto()){event.preventDefault();const opciones=this.filtradas();if(opciones.length)this.elegir(opciones[Math.max(0,this.indice)]);else this.abierto.set(false);}
  }
}

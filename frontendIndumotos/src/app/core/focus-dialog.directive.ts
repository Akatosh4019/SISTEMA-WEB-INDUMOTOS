import { AfterViewInit, Directive, ElementRef, HostListener, OnDestroy, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
@Directive({selector:'[appFocusDialog]'})
export class FocusDialogDirective implements AfterViewInit,OnDestroy {
 private readonly doc=inject(DOCUMENT);private readonly host=inject<ElementRef<HTMLElement>>(ElementRef);
 private readonly anterior=this.doc.activeElement as HTMLElement|null;
 private controles(){return Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]')).filter(e=>e.getClientRects().length>0);}
 ngAfterViewInit(){this.controles()[0]?.focus();}
 ngOnDestroy(){this.anterior?.focus();}
 @HostListener('keydown',['$event']) teclado(e:KeyboardEvent){if(e.key!=='Tab')return;const c=this.controles(),first=c[0],last=c.at(-1);if(e.shiftKey&&this.doc.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&this.doc.activeElement===last){e.preventDefault();first?.focus();}}
}

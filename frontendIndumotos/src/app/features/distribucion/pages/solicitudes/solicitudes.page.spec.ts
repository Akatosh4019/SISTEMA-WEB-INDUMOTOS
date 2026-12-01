import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { SolicitudesApi } from '../../data/solicitudes.api';
import { SolicitudesPage } from './solicitudes.page';

describe('Consulta de reposiciones cerradas',()=>{
 it('conserva datos e historial sin coordinación en reposiciones anuladas',()=>{
  TestBed.configureTestingModule({imports:[SolicitudesPage],providers:[provideRouter([]),{provide:SolicitudesApi,useValue:{listar:()=>of({body:[],headers:{get:()=> '0'}}),envios:()=>of([])}}]});
  TestBed.inject(AuthService).access.set({usuarioId:9,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[{codigo:'VENTA_ATENDER',permitido:true}]});
  const f=TestBed.createComponent(SolicitudesPage),p=f.componentInstance;
  for(const estado of ['ANULADA','RECHAZADA','ATENDIDA','PENDIENTE']){
   p.detalle.set({id:2,estado,destinoNombre:'Tienda Puruchuco',solicitante:'sixto',lineas:[{marca:'AMAO',modelo:'TEKKEN 300',color:'NEGRO',cantidad:2}]} as any);f.detectChanges();
   const texto=f.nativeElement.textContent;
   expect(texto).toContain('TEKKEN 300');expect(texto).toContain('Historial de estados');
   expect(texto.includes('Coordinar la reposición')).toBe(estado==='PENDIENTE');
   expect(texto.includes('para ensamblaje')).toBe(estado==='PENDIENTE');
  }
 });
});

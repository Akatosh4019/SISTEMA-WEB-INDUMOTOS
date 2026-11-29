import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting,HttpTestingController} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {AuthService} from '../core/auth.service';
import {EnsamblajePage} from './ensamblaje.page';
const moto={id:1,marca:'RONCO',modelo:'CITY',color:'GRIS',chasis:'PRUEBA1234',numeroMotor:'M',dua:'D',itemDua:'1',ubicacion:'Almacén',preparacion:'EN_CAJA',disponibilidad:'DISPONIBLE',motivo:'',puedeSolicitar:true,solicitudPropiaActiva:false,armadoPendiente:false,actualizadoEn:null};
function preparar(){TestBed.configureTestingModule({imports:[EnsamblajePage],providers:[provideRouter([]),provideHttpClient(),provideHttpClientTesting()]});TestBed.inject(AuthService).access.set({usuarioId:1,nombreUsuario:'cristian',rolCodigo:'FACTURACION',permisos:[]});const f=TestBed.createComponent(EnsamblajePage);const h=TestBed.inject(HttpTestingController);f.detectChanges();h.expectOne('/api/v1/ensamblaje').flush([]);h.expectOne('/api/v1/ensamblaje/mecanicos').flush(['MOISES','JAIR','WILLIAM','GAEL']);h.expectOne('/api/v1/comercial/opciones').flush([]);return {f,h,p:f.componentInstance};}
describe('Pedido de ensamblaje',()=>{
 it('permite una vendida en caja y explica si ya está armada',()=>{const {p,h}=preparar();expect(p.motivo({...moto,disponibilidad:'VENDIDA',puedeSolicitar:false})).toBe('');expect(p.motivo({...moto,preparacion:'ARMADA'})).toContain('ya está armada');h.verify();});
 it('envía el chasis seleccionado mediante su id y conserva los datos al fallar',()=>{const {p,h}=preparar();p.elegir(moto);p.mecanico='JAIR';p.enviar();const r=h.expectOne('/api/v1/ensamblaje');expect(r.request.body).toEqual({motocicletaId:1,mecanico:'JAIR',observacion:'',reposicionId:null});r.flush({error:'Pedido activo'},{status:409,statusText:'Conflict'});expect(p.seleccion()?.chasis).toBe('PRUEBA1234');expect(p.error()).toContain('Pedido activo');h.verify();});
 it('actualiza la bandeja después del envío y bloquea duplicar el pedido',()=>{const {p,h,f}=preparar();p.elegir(moto);p.mecanico='MOISES';p.enviar();h.expectOne('/api/v1/ensamblaje').flush({id:3,mecanico:'MOISES'});h.expectOne('/api/v1/ensamblaje').flush([]);f.detectChanges();expect(p.aviso()).toContain('enviado a Almacén');expect(p.motivo(p.seleccion()!)).toContain('pedido activo');p.enviar();h.expectNone('/api/v1/ensamblaje');h.verify();});
});

import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FotoMotoComponent } from './foto-moto.component';
describe('Foto de motocicleta',()=>{
 it('muestra alternativa sin crear una imagen rota cuando no hay foto',()=>{
  TestBed.configureTestingModule({imports:[FotoMotoComponent],providers:[provideHttpClient(),provideHttpClientTesting()]});
  const f=TestBed.createComponent(FotoMotoComponent);f.componentRef.setInput('motoId',20);f.detectChanges();
  const http=TestBed.inject(HttpTestingController);const crear=vi.spyOn(URL,'createObjectURL');
  http.expectOne('/api/v1/comercial/motos/20/imagen').flush(null,{status:204,statusText:'No Content'});f.detectChanges();
  expect(f.nativeElement.textContent).toContain('Foto no disponible');expect(f.nativeElement.querySelector('img')).toBeNull();expect(crear).not.toHaveBeenCalled();crear.mockRestore();http.verify();
 });
});

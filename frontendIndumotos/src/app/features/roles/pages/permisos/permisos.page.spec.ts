import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PermisosPage } from './permisos.page';
import { Detalle, Rol } from '../../models/permisos.model';

const almacen: Rol = { id: 2, codigo: 'ALMACEN', nombre: 'Almacén', descripcion: 'Recepción', estado: 'ACTIVO', trabajadores: 3, permisos: 1, base: true };
const vitrina: Rol = { id: 8, codigo: 'VITRINA', nombre: 'Vitrina', descripcion: 'Pantalla de mostrador', estado: 'ACTIVO', trabajadores: 1, permisos: 1, base: true };

function crear() {
  TestBed.configureTestingModule({ imports: [PermisosPage], providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(PermisosPage);
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/v1/roles').flush([almacen, vitrina]);
  fixture.detectChanges();
  return { fixture, http, page: fixture.componentInstance };
}

describe('PermisosPage', () => {
  it('agrupa los permisos por área y guarda los cambios del rol', () => {
    const { fixture, http, page } = crear();
    expect(fixture.nativeElement.textContent).toContain('Almacén');
    page.abrir(almacen);
    const detalle: Detalle = { rol: almacen, rolFijo: null, permisos: [
      { codigo: 'LLEGADAS_REGISTRAR', nombre: 'Registrar llegadas', descripcion: '', asignado: true, bloqueo: null },
      { codigo: 'INVENTARIO_CONSULTAR', nombre: 'Consultar inventario', descripcion: '', asignado: false, bloqueo: null },
      { codigo: 'CATALOGO_VER', nombre: 'Ver catálogo', descripcion: '', asignado: false, bloqueo: null },
      { codigo: 'USUARIOS_CREAR', nombre: 'Crear cuentas', descripcion: '', asignado: false, bloqueo: 'Reservado para Administración' }] };
    http.expectOne('/api/v1/roles/ALMACEN').flush(detalle);
    fixture.detectChanges();
    expect(page.grupos().map(g => g.area.nombre)).toEqual(['Inventario y llegadas', 'Catálogo', 'Administración']);
    expect(fixture.nativeElement.textContent).toContain('Reservado para Administración');

    page.cambiarPermiso(detalle.permisos[3]);
    expect(page.seleccionados().has('USUARIOS_CREAR')).toBe(false);
    page.alternarGrupo(page.grupos()[0].items);
    page.cambiarPermiso(detalle.permisos[2]);
    expect(page.cambios()).toBe(true);
    page.guardar();
    const cambio = http.expectOne('/api/v1/roles/ALMACEN/permisos');
    expect([...cambio.request.body.codigos].sort()).toEqual(['CATALOGO_VER', 'INVENTARIO_CONSULTAR', 'LLEGADAS_REGISTRAR']);
    cambio.flush({ ...detalle, rol: { ...almacen, permisos: 3 }, permisos: detalle.permisos.map(p => ({ ...p, asignado: p.codigo !== 'USUARIOS_CREAR' })) });
    http.expectOne('/api/v1/roles').flush([{ ...almacen, permisos: 3 }, vitrina]);
    expect(page.cambios()).toBe(false);
    expect(page.aviso()).toContain('Permisos de Almacén actualizados');
    http.verify();
  });

  it('muestra Vitrina con permisos fijos y no permite cambiarlos', () => {
    const { fixture, http, page } = crear();
    page.abrir(vitrina);
    const detalle: Detalle = { rol: vitrina, rolFijo: 'La pantalla de mostrador solo puede ver el catálogo.', permisos: [
      { codigo: 'CATALOGO_VER', nombre: 'Ver catálogo', descripcion: '', asignado: true, bloqueo: null },
      { codigo: 'INVENTARIO_CONSULTAR', nombre: 'Consultar inventario', descripcion: '', asignado: false, bloqueo: 'No disponible para la pantalla de mostrador' }] };
    http.expectOne('/api/v1/roles/VITRINA').flush(detalle);
    fixture.detectChanges();
    expect(page.editable()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Permisos fijos.');
    const casillas = [...fixture.nativeElement.querySelectorAll('.perm input')] as HTMLInputElement[];
    expect(casillas.every(c => c.disabled)).toBe(true);
    page.cambiarPermiso(detalle.permisos[1]);
    page.guardar();
    http.expectNone('/api/v1/roles/VITRINA/permisos');
    expect(fixture.nativeElement.textContent).not.toContain('Guardar permisos');
    expect(fixture.nativeElement.textContent).not.toContain('Eliminar rol');
    http.verify();
  });

  it('crea un rol y abre sus permisos para asignarlos', () => {
    const { http, page } = crear();
    page.abrirNuevo();
    page.formRol = { codigo: 'supervisor', nombre: 'Supervisor de tienda', descripcion: '', estado: 'ACTIVO' };
    page.guardarRol();
    const alta = http.expectOne(r => r.method === 'POST' && r.url === '/api/v1/roles');
    expect(alta.request.body).toEqual({ codigo: 'SUPERVISOR', nombre: 'Supervisor de tienda', descripcion: '' });
    const nuevo: Rol = { id: 9, codigo: 'SUPERVISOR', nombre: 'Supervisor de tienda', descripcion: null, estado: 'ACTIVO', trabajadores: 0, permisos: 0, base: false };
    alta.flush(nuevo);
    http.expectOne('/api/v1/roles').flush([almacen, vitrina, nuevo]);
    http.expectOne('/api/v1/roles/SUPERVISOR').flush({ rol: nuevo, rolFijo: null, permisos: [] });
    expect(page.formularioAbierto()).toBe(false);
    expect(page.detalle()!.rol.codigo).toBe('SUPERVISOR');
    http.verify();
  });
});

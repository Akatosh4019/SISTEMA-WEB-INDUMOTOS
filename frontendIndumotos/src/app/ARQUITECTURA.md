# Arquitectura del frontend de Indumotos

Angular 21 con componentes independientes (standalone), signals y sin zone.js. La aplicación sigue la estructura estándar de Angular (**core / layout / shared / features**) y, dentro de cada módulo, una separación **por capas**.

```
src/app/
├── core/          servicios únicos de toda la aplicación
│   ├── auth/      sesión, guards, interceptor, permisos, roles, política de contraseñas
│   ├── http/      manejo de errores de la API
│   ├── theme/     tema claro/oscuro
│   ├── models/    modelos compartidos entre módulos (estados de la moto)
│   └── data/      datos compartidos entre módulos (referencias de la empresa)
├── layout/        armazón: menú, encabezado y Mi perfil (con sus capas data/ y models/)
├── shared/        piezas reutilizables sin lógica de negocio
│   ├── components/  modal, barra de filtros, paginador, selector con búsqueda, logo
│   └── utils/       CSV, paginación
└── features/      un módulo por área del negocio
    └── <módulo>/
        ├── pages/        capa de presentación: pantallas que abre una ruta
        ├── components/   capa de presentación: piezas propias del módulo
        ├── data/         capa de datos: <nombre>.api.ts, única que usa HttpClient
        ├── models/       capa de modelos: interfaces y tipos del contrato con la API
        ├── utils/        funciones puras del módulo (si las necesita)
        └── <módulo>.routes.ts   rutas del módulo (con su permiso)
```

## Reglas de dependencia

| Capa | Puede usar | No debe usar |
|---|---|---|
| `pages` / `components` (presentación) | su `data` y `models`, `shared`, `core` | `HttpClient` directamente |
| `data` (datos) | `HttpClient`, `models` | componentes |
| `models` | otros `models` | nada de Angular |
| `shared` | `core` | ningún `feature` |
| `core` | — | ningún `feature` |

Un módulo no importa pantallas de otro módulo. Lo que se comparte entre módulos vive en `core/` (servicios y modelos) o en `shared/` (componentes).

## Módulos

| Módulo | Rutas | Contenido |
|---|---|---|
| `acceso` | `/login` | Inicio de sesión y pedido de ayuda para recuperar el acceso. |
| `inicio` | `/app` | Panel principal. |
| `inventario` | `/app/inventario`, `/app/inventario/:id/historial` | Motos, registro por guía, ficha, disponibilidad y diferencias. |
| `llegadas` | `/app/llegadas` | Guías recibidas, fotos, papelera y retiros. |
| `distribucion` | `/app/solicitudes`, `/app/seguimiento`, `/app/ubicaciones` | Solicitudes de ensamblaje, preparación, traslados y sedes. |
| `ventas` | `/app/ventas/buscar`, `/app/ventas/solicitudes` | Buscar motos y solicitudes de venta. |
| `catalogo` | `/app/modelos` | Modelos, colores, tipos y ficha técnica. |
| `trabajadores` | `/app/usuarios` | Cuentas, sede, datos y acceso del personal. |
| `roles` | `/app/permisos` | Roles y permisos. |
| `reportes` | `/app/reportes` | Ventas, rotación de stock, PDF y CSV. |

Las rutas de cada módulo están en `features/<módulo>/<módulo>.routes.ts` y se reúnen en `app.routes.ts`. La API comprueba los permisos en cada petición; ocultar una ruta o un botón no reemplaza esa comprobación.

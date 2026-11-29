# Búsqueda y solicitudes de venta

Comercial consulta el inventario real mediante Buscar motocicletas. Puede combinar marca, modelo y color o buscar por chasis completo o sus cuatro últimos caracteres. La búsqueda no reserva unidades.

Cada resultado separa ubicación, preparación y disponibilidad. Sin confirmar indica que no existe un registro de preparación; no se supone que una moto está armada solo porque está en tienda. Vendida tampoco confirma una entrega al cliente.

Ver detalle muestra motor, DUA e ítem y permite copiar los datos ordenados. Solicitar para venta vuelve a validar la unidad en el servidor y crea un compromiso exclusivo. La solicitud no es un pago, una venta ni una separación con adelanto.

Mis solicitudes permite consultar solo los pedidos propios y su historial. Una pendiente se cancela con motivo y confirmación. En atención se solicita cancelación; el compromiso se mantiene hasta que el responsable acepta o decide continuar con motivo. La bandeja del equipo está reservada a quienes atienden ventas o registran preparación.

Atención de ventas permite iniciar atención, rechazar y responder cancelaciones. El personal autorizado registra preparación por unidad: en caja, en espera, en ensamblaje o armada. Cada cambio conserva actor, motivo y fecha. Registrar venta realizada exige los permisos de ventas y tienda y las referencias de pago, comprobante e importe. Se reutilizan las validaciones existentes del backend. El sistema no cobra ni emite comprobantes.

Reposición de tienda y Seguimiento de reposición conservan el recorrido anterior por modelos y cantidades. Son diferentes de una solicitud de venta sobre una unidad concreta.

## Comprobación

La búsqueda no carga todo el inventario al abrirse. Las listas tienen páginas de diez resultados. Las solicitudes se actualizan cada quince segundos mientras no haya un detalle abierto. El detalle se vuelve a consultar al abrirlo para mostrar el estado vigente. Los errores se muestran sin perder lo escrito. Los modales admiten Escape, control de foco y regreso al botón de origen. Se reutilizan el logo y las variables de tema claro y oscuro.

Pruebas automatizadas: búsqueda solamente por chasis; bloqueo de unidades vendidas en la interfaz; creación y actualización de resultados; conflicto de disponibilidad; cancelación con motivo y consulta propia. Las pruebas del servidor verifican los permisos y la exclusividad real de la unidad en PostgreSQL.

## Alcance pendiente de acuerdo

El compromiso no tiene vencimiento automático. Su cancelación o rechazo lo libera; no define una separación comercial con adelanto. No se registran clientes, cobros, trámites de SUNAT, entrega final o un historial general de mantenimientos. Los nombres de trabajadores no determinan los permisos. La asignación de funciones reales se revisa con el equipo y la empresa.

# ServiceProviderModerationTab

## Responsabilidad

Muestra solicitudes de perfiles profesionales y perfiles publicados que se pueden pausar. Solo opera sobre el dominio F4-SVC.

La vista reutiliza `AdminModuleHeader` y `AdminReviewCard` con las colas de Materiales y Postulaciones. Las decisiones y la bitácora permanecen propias del módulo de Servicios.

## Filtros y datos

Consulta hasta 100 perfiles recientes y permite filtrar en el navegador por estado, texto, categoría, provincia y fecha de recepción. El panel indica cuántos perfiles se cargaron y permite restablecer los filtros. Las tarjetas muestran descripción, cobertura municipal, fechas y fotos disponibles.

Las rutas de fotos se validan y se firman por cinco minutos en los buckets privados actuales y heredados. Una falla al firmar no bloquea la cola ni sus acciones. La lectura no solicita ni muestra teléfono, WhatsApp, propietario ni datos internos ajenos a la revisión.

## Acceso y acciones

- Solo se monta dentro de la compuerta administrativa existente.
- RLS restringe las filas y las fotos a la sesión de administrador; la decisión usa `moderate_home_service_provider`.
- Rechazar o pausar abre `ModerationReasonDialog`; exige cinco caracteres no blancos como mínimo, limita el motivo a 500 y solo lo envía al confirmar.
- La bitácora pertenece al dominio de servicios y no incluye reseñas ni materiales.

## Verificación

`ServiceProviderModerationTab.test.tsx` cubre campos solicitados, cobertura y fotos firmadas, filtros de estado y la acción de aprobación. `AdminMarketplaceQueue.test.tsx` cubre búsqueda, reinicio e intervalos de fecha inválidos.
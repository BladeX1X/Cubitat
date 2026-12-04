# ServiceProviderModerationTab

## Responsabilidad

Muestra solicitudes de perfiles de profesionales y perfiles publicados que se
pueden pausar. Solo opera sobre el dominio F4-SVC.

La presentación comparte `AdminModuleHeader` y `AdminReviewCard` con la
moderación de materiales y postulaciones: encabezado administrativo, botón de
actualización, tarjetas, badges de estado, jerarquía tipográfica y separación
de acciones consistentes. La información y las acciones siguen siendo propias
del módulo de servicios.

## Acceso y límites

- Solo se monta cuando F4-SVC está habilitado, dentro de la compuerta
  administrativa AAL2 existente.
- El cliente no recibe `owner_id`, contacto del propietario ni otros metadatos
  internos de las filas.
- La acción usa `moderate_home_service_provider`; el rol y AAL2 se comprueban en PostgreSQL.
- La bitácora pertenece al dominio de servicios y no incluye reseñas ni materiales.
- La cola consulta en el servidor 20 perfiles por página, solicita el total exacto,
  ordena los registros más recientes primero y conserva acceso a los anteriores
  con `AdminPagination`.
- Si una decisión quita el último registro de la última página, vuelve a la
  página disponible más cercana.
- Rechazar o pausar abre `ModerationReasonDialog`; requiere al menos cinco
  caracteres no blancos, limita la entrada a 500 caracteres y envía el motivo a
  la RPC únicamente al confirmar. Cancelar o cerrar no ejecuta la decisión.

## Verificación

`ServiceProviderModerationTab.test.tsx` comprueba que el perfil más reciente
aparece primero, que el total exacto controla la paginación y que es posible
consultar registros posteriores a la primera página. La autorización de lectura
y las decisiones administrativas permanecen en Supabase y se validan en sus
políticas/RPC. En producción, probar con perfiles sintéticos autorizados y
retirarlos del catálogo público después de verificar su publicación.

# MaterialModerationTab

Administra la cola de revisión de anuncios de materiales. La lectura consulta solo campos necesarios para la revisión bajo la política RLS administrativa; no pide contactos ni identificadores del propietario.

## Filtros y datos

Consulta todos los anuncios pendientes mediante páginas de 100 filas y hasta los 100 anuncios publicados más recientes. Así, las publicaciones recientes no desplazan solicitudes pendientes antiguas fuera de la cola. Permite filtrar en el navegador por estado, texto, categoría, provincia y fecha de recepción. Muestra el conteo cargado y permite limpiar los filtros. Las tarjetas muestran precio y moneda declarados, municipio, disponibilidad, fechas y fotos.

`materialModerationRepository` valida las rutas asociadas a cada anuncio y firma las imágenes privadas durante cinco minutos. Una falla de firma no bloquea la lectura ni las decisiones. Una foto externa o de otro anuncio nunca se firma.

## Acciones

El encabezado y la tarjeta reutilizan los componentes comunes con Servicios y Postulaciones. Aprobar, rechazar o pausar conserva las reglas del módulo y usa `moderate_material_listing`. Rechazar o pausar abre `ModerationReasonDialog`; exige cinco caracteres no blancos como mínimo, limita el motivo a 500 y solo lo envía al confirmar.

## Verificación

`MaterialModerationTab.test.tsx` cubre información de precio/moneda, municipio, disponibilidad y filtros. `materialModerationRepository.test.ts` cubre selección de columnas, lectura paginada de todos los pendientes y publicaciones recientes, y firma de fotos privadas.

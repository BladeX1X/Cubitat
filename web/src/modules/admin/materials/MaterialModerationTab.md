# MaterialModerationTab

Administra la cola de revisión de anuncios de materiales. La lectura consulta solo campos necesarios para la revisión bajo la política RLS administrativa; no pide contactos ni identificadores del propietario.

## Filtros y datos

Consulta hasta 100 anuncios recientes y permite filtrar en el navegador por estado, texto, categoría, provincia y fecha de recepción. Muestra el conteo cargado y permite limpiar los filtros. Las tarjetas muestran precio y moneda declarados, municipio, disponibilidad, fechas y fotos.

`materialModerationRepository` valida las rutas asociadas a cada anuncio y firma las imágenes privadas durante cinco minutos. Una falla de firma no bloquea la lectura ni las decisiones. Una foto externa o de otro anuncio nunca se firma.

## Acciones

El encabezado y la tarjeta reutilizan los componentes comunes con Servicios y Postulaciones. Aprobar, rechazar o pausar conserva las reglas del módulo y usa `moderate_material_listing`. Rechazar o pausar abre `ModerationReasonDialog`; exige cinco caracteres no blancos como mínimo, limita el motivo a 500 y solo lo envía al confirmar.

## Verificación

`MaterialModerationTab.test.tsx` cubre información de precio/moneda, municipio, disponibilidad y filtros. `materialModerationRepository.test.ts` cubre selección de columnas, lectura reciente, filtrado por estado y firma de fotos privadas.
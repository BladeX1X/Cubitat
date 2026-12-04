# MaterialModerationTab

Administra la cola de revisión de publicaciones de materiales. La consulta
administrativa devuelve las referencias fotográficas sin hacer público el
bucket. `materialModerationRepository` valida las rutas y solicita enlaces
firmados de cinco minutos con la sesión de administración; una falla de firma
no bloquea la lectura de datos ni las decisiones de moderación.

El encabezado, las tarjetas, las badges y la distribución de acciones reutilizan
los componentes de presentación comunes con Servicios y Postulaciones, para
mantener la misma estructura visual sin mezclar sus reglas de moderación.

Las fotos se muestran en miniaturas que pueden abrirse individualmente. Una
publicación sin fotos y una falla al firmarlas tienen mensajes distintos. La
decisión (aprobar, rechazar o pausar) sigue usando la RPC
`moderate_material_listing`.

Rechazar o pausar abre `../components/ModerationReasonDialog.md`: el motivo se
valida con cinco caracteres no blancos como mínimo, se limita a 500 caracteres
y solo se envía al confirmar. Cancelar o cerrar no ejecuta la decisión.

# AdminMarketplaceQueue

Controles compartidos para revisar publicaciones de Servicios y Materiales.
Filtra en el navegador todos los registros pendientes y las cien publicaciones
más recientes devueltas por cada consulta administrativa, por estado, búsqueda
de texto, categoría, provincia y fecha de recepción. Incluye conteos por estado,
cantidad filtrada, rango inválido y acción para limpiar filtros.

El componente no consulta la base de datos ni ejecuta acciones de moderación. El
módulo que lo usa conserva su autorización, datos y decisiones. El conteo de
pendientes es completo; el conteo de publicaciones corresponde a las cien más
recientes disponibles para revisión.

## Verificación

`AdminMarketplaceQueue.test.tsx` cubre estado, texto, fecha inválida y limpieza.

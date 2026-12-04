# AdminMarketplaceQueue

Controles compartidos para revisar publicaciones de Servicios y Materiales.
Filtra en el navegador los últimos cien registros devueltos por la consulta
administrativa por estado, búsqueda de texto, categoría, provincia y fecha de
recepción. Incluye conteos por estado, cantidad filtrada, rango inválido y acción
para limpiar filtros.

El componente no consulta la base de datos ni ejecuta acciones de moderación. El
módulo que lo usa conserva su autorización, datos y decisiones. La cola indica
el límite de registros cargados para que el resultado no parezca un conteo total.

## Verificación

`AdminMarketplaceQueue.test.tsx` cubre estado, texto, fecha inválida y limpieza.

# Caché breve de catálogos públicos

Servicios y Materiales conservan en memoria la página pública consultada, con
una clave que incluye filtros y paginación. Al regresar al catálogo, la vista
aparece inmediatamente y Supabase actualiza el contenido en segundo plano.

La duración máxima es de 45 minutos. Las galerías usan URLs firmadas con una
hora de vigencia, por lo que la caché no presenta esas URLs tras su vencimiento.
No se persiste contenido en `localStorage`, IndexedDB o Cache Storage y no se
habilita lectura offline. Las consultas del catálogo no incluyen teléfonos ni
otros datos de contacto privados.

La caché es independiente para Servicios y Materiales, así como para cada
combinación de filtros y página. Si falla la actualización de una entrada aún
vigente, se conservan los resultados visibles.

La cobertura está en `src/modules/catalog-explorer/catalogSnapshotCache.test.ts`
y en las pruebas de regreso de `ServiceDirectoryPage` y
`MaterialsMarketplacePage`.

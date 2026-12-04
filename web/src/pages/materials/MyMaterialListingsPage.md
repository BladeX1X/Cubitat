# MyMaterialListingsPage

## Responsabilidad

Lista los anuncios propios mediante `get_my_material_listings`, muestra el
estado y permite editar los no archivados.

## Reglas

- La propiedad se determina en el servidor; el cliente no envía `owner_id`.
- La presentación reutiliza `AccountListingsFrame`: encabezado destacado,
  contador, acción para crear, filtros con conteos y cuadrícula responsive de
  tarjetas con imagen, categoría, ubicación, precio, disponibilidad y estado.
- Los borradores locales aparecen como tarjetas y en el filtro Borradores; se
  pueden reanudar o eliminar. Las ediciones locales se pueden continuar desde
  la tarjeta del anuncio.
- Los anuncios archivados no se pueden editar.
- Todos los anuncios propios, incluidos los archivados, pueden eliminarse desde
  su tarjeta tras una confirmación explícita. La base de datos verifica la
  propiedad y la interfaz elimina también las fotos privadas que quedan sin
  referencias.
- Las tarjetas muestran la portada privada del anuncio mediante una URL firmada
  temporal. Solo se firma si la ruta pertenece al usuario y al anuncio; si
  Storage falla, la lista sigue disponible y muestra el fallback. La copia
  offline guarda rutas, nunca URLs firmadas temporales.
- La página distingue carga inicial, error, vacío y lista cargada. Un error
  inicial no aparece como lista vacía; una actualización fallida conserva
  resultados previos.
- Si existe una copia local del usuario actual, se muestra inmediatamente y se
  actualiza en segundo plano sin un aviso de copia o sincronización. La carga de
  borradores no bloquea anuncios disponibles; cuando no hay anuncios conocidos,
  se espera a resolver anuncios y borradores antes de mostrar el vacío.
- La copia está asociada al UID actual; nunca se presenta al cambiar de cuenta.
- La gestión se integra en `AccountLayout`; los roles agente/admin conservan el
  acceso al Panel de Agente.

## Offline

Después de una lectura correcta, Mis materiales guarda una copia privada por
usuario en IndexedDB y la muestra identificada como posiblemente desactualizada
si falla la lectura remota. El cierre de sesión elimina las copias privadas.

## Verificación

`MyMaterialListingsPage.test.tsx` verifica presentación, carga inicial, conteos,
filtros, confirmación, cancelación y conservación del anuncio cuando falla el
borrado.
`e2e/my-marketplace-listings.spec.ts` valida estados y política de edición con
una API simulada. La propiedad y persistencia deben verificarse aparte contra
Supabase.

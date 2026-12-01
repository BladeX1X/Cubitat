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
- Las tarjetas muestran la portada privada del anuncio mediante una URL firmada
  temporal. Solo se firma si la ruta pertenece al usuario y al anuncio; si
  Storage falla, la lista sigue disponible y muestra el fallback. La copia
  offline guarda rutas, nunca URLs firmadas temporales.
- La página distingue carga, error, vacío y lista cargada. Un error inicial no
  aparece como lista vacía; una actualización fallida conserva resultados previos.
- El contador permanece en carga hasta resolver los anuncios remotos y los
  borradores locales, y la cuadrícula conserva su estado de carga en ese
  intervalo; así no aparecen un cero ni un estado vacío provisionales.
- La gestión se integra en `AccountLayout`; los roles agente/admin conservan el
  acceso al Panel de Agente.

## Offline

Después de una lectura correcta, Mis materiales guarda una copia privada por
usuario en IndexedDB y la muestra identificada como posiblemente desactualizada
si falla la lectura remota. El cierre de sesión elimina las copias privadas.

## Verificación

`MyMaterialListingsPage.test.tsx` verifica presentación, carga inicial, conteos
y filtros.
`e2e/my-marketplace-listings.spec.ts` valida estados y política de edición con
una API simulada. La propiedad y persistencia deben verificarse aparte contra
Supabase.

# MyServiceProfilesPage

## Responsabilidad

Lista los perfiles propios y sus estados mediante `get_my_home_service_providers`.
Permite crear y editar perfiles pendientes, rechazados, pausados y publicados.
Al guardar cambios en un perfil publicado, este vuelve a revisión y deja de
aparecer en el directorio hasta que Moderación lo apruebe nuevamente.

## Reglas

- El servidor determina propiedad y estado editable; el cliente no manda `owner_id`.
- Rechazados y pausados vuelven a revisión al guardarse.
- Cada perfil propio puede eliminarse desde su tarjeta, con confirmación que
  explica el carácter irreversible; el servidor limita el borrado al dueño y
  sus fotos privadas se limpian después de eliminar la referencia.
- La vista requiere sesión y nunca lista perfiles de otras cuentas.
- La presentación reutiliza `AccountListingsFrame`: encabezado destacado,
  contador, acción para crear, filtros con conteos y cuadrícula responsive de
  tarjetas con imagen, categoría, ubicación, descripción y estado.
- Los borradores locales aparecen como tarjetas y en el filtro Borradores; se
  pueden reanudar o eliminar. Las ediciones locales se pueden continuar desde
  la tarjeta del perfil solo cuando contienen cambios frente a la versión del
  servidor, fotos nuevas o una solicitud explícita de envío al recuperar
  conexión. Los autoguardados idénticos no muestran estado pendiente; la
  comparación ignora el paso del formulario y las URLs firmadas temporales.
- La página conserva los estados iniciales de carga, error, vacío y reintento.
- Si existe una copia local del usuario actual, se muestra inmediatamente y se
  actualiza en segundo plano sin un aviso de copia o sincronización. La carga de
  borradores no bloquea perfiles que ya están disponibles; cuando no hay perfiles
  conocidos, se espera a resolver perfiles y borradores antes de mostrar el vacío.
- La copia está asociada al UID actual; nunca se presenta al cambiar de cuenta.
- La gestión se integra en `AccountLayout`; los roles agente/admin conservan el
  acceso al Panel de Agente.

## Offline

Después de una lectura correcta, Mis servicios guarda una copia privada por
usuario en IndexedDB y la muestra identificada como posiblemente desactualizada
si falla la lectura remota. El cierre de sesión elimina las copias privadas.

## Verificación

`MyServiceProfilesPage.test.tsx` cubre el marco compartido, carga inicial,
conteos, filtros y confirmación/cancelación del borrado.
Probar también con cuentas distintas, borradores locales y estados de revisión;
la propiedad y persistencia deben verificarse contra Supabase.

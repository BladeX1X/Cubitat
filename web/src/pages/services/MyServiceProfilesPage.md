# MyServiceProfilesPage

## Responsabilidad

Lista los perfiles propios y sus estados usando exclusivamente la RPC
`get_my_home_service_providers`. Permite crear y editar perfiles pendientes,
rechazados o pausados; los publicados son de solo lectura hasta definir el flujo
de edición que los devuelva a moderación.

## Reglas

- El servidor determina propiedad y estado editable; el cliente no manda `owner_id`.
- Rechazados y pausados vuelven a revisión al guardarse; el mensaje de éxito lo
  presenta como envío a revisión.
- La vista requiere sesión y nunca lista perfiles de otras cuentas.
- La pantalla maneja carga, error, vacío y reintento.
- Si existe una copia offline y falla la lectura remota, se informa del fallo y
  se conserva la copia marcada como posiblemente desactualizada.
- La gestión se integra en `AccountLayout`, con `Mis servicios` seleccionado y
  acceso a Cuenta, Favoritos, Mis publicaciones y Mis materiales cuando están
  habilitados. Los roles agente/admin conservan también el acceso al Panel de
  Agente en esta vista.

## Verificación

Probar con dos cuentas distintas que cada una solo ve sus perfiles, además de
estados pendientes/rechazados/pausados y rechazo seguro de un ID ajeno.
# Acceso offline a perfiles propios — implementación local — 2026-11-30

Mis servicios guarda en IndexedDB una copia por usuario después de una carga online y la usa si falla la conexión. Cada perfil conserva su acción de edición; los cambios pendientes aparecen identificados y se reanudan desde la ficha de edición. La copia propia se limpia al cerrar sesión. Implementación local, pendiente despliegue.

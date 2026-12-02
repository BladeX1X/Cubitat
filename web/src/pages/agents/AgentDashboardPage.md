# Panel privado del agente

## Responsabilidad

`AgentDashboardPage` comprueba el acceso de agentes verificados y presenta el
flujo de captación de usuarios mediante `AgentGrowthPanel`. La página no muestra
el resumen inmobiliario ni la lista de publicaciones del agente.

## Acceso

- Se requiere rol canónico `agent` o `admin` y KYC `verified`.
- Los administradores verificados también pueden acceder al panel.
- La última elegibilidad positiva se restaura desde una copia ligada al UID
  mientras se confirma rol y KYC en el servidor. La copia permite mostrar la
  vista previa, pero no reemplaza las comprobaciones de autorización de las RPC.
- Si el servidor revoca la elegibilidad, se borra la copia y se oculta el panel.
- Si falla la consulta y no hay copia, se muestra un error seguro y una acción
  para reintentar; los usuarios no elegibles reciben acceso a Mi cuenta.

## Interfaz y datos

- La navegación de cuenta mantiene el acceso al panel.
- La sección principal invita a compartir el enlace personal de registro y
  permite recuperarlo, crearlo bajo acción explícita y copiarlo.
- El panel muestra primero la elegibilidad, el enlace y los agregados de
  captación guardados para el UID actual; rol/KYC y métricas se revalidan en
  segundo plano. Si no se puede revalidar acceso, conserva los últimos datos con
  un aviso de estado; si el servidor revoca el acceso, los oculta y limpia la
  elegibilidad guardada. El cierre de sesión borra ambas copias locales.
- El enlace guardado vuelve a cargarse después de una recarga; esa lectura no
  crea ni reactiva códigos.
- No se presentan oportunidades ni herramientas para gestionarlas, y tampoco
  publicaciones, vistas o contactos de inmuebles.
- El total de registros atribuidos se consulta desde una fuente privada del
  servidor y solo muestra el agregado propio del agente. El total de usuarios
  con plan pagado permanece no disponible hasta que exista el procesamiento y
  registro de suscripciones/pagos.

## Verificación

Las pruebas confirman la elegibilidad del agente, la ausencia de las secciones
retiradas y la continuidad del enlace personal de captación.

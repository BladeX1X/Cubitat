# Correos de alertas de búsqueda

`alert-email-dispatcher.ts` procesa la cola privada `notifications` usando
`claim_pending_alert_emails` con `service_role` y entrega por Resend. No toma
correos ni direcciones de la solicitud del navegador.

## Elegibilidad y flujo

- La notificación interna de coincidencia sigue disponible para cualquier dueño
  de una alerta activa.
- La migración productiva de elegibilidad solo encola correo cuando el perfil
  destino tiene `verification_status = 'verified'`.
- Antes de enviar, el Worker vuelve a leer `profiles.verification_status`; si la
  verificación se retiró mientras el aviso estaba en cola, marca esa entrega
  `not_applicable` y no llama a Resend.
- La RPC devuelve `action_path` y el correo enlaza a esa ruta interna. Rutas
  externas o malformadas usan `/resultados` como alternativa.
- La clave de idempotencia se deriva del UUID de la notificación. Hay máximo de
  tres intentos, reclamación con `SKIP LOCKED` y recuperación de reclamos
  vencidos a los 30 minutos.
- La lectura de perfil necesita permiso de servicio para `id`, `email` y
  `verification_status`. Si la consulta falla después del reclamo, el Worker
  devuelve cada fila a `pending` o `failed` según los intentos; no la deja en
  `processing`. El log registra solo la fase y el código HTTP, sin datos del
  destinatario ni del proveedor.
- El Worker de Producción solo añade el despachador al cron cuando
  `SEARCH_ALERT_EMAILS_ENABLED === 'true'`. La bandera no se habilita hasta que
  la migración se integre y se aplique con su workflow dedicado.
- La migración inicial marca los correos pendientes anteriores como
  `not_applicable` para no enviar alertas históricas en una ráfaga al activar.

## Configuración

Se requieren los bindings secretos `SUPABASE_SERVICE_ROLE_KEY` y
`RESEND_API_KEY`, más `ALERT_EMAIL_FROM`, `PUBLIC_SITE_URL` y
`VITE_SUPABASE_URL`. En Producción el cron ya corre cada minuto. La activación
debe ocurrir después de confirmar el ledger de migraciones y sus postchecks;
no añadir direcciones personales ni claves a archivos versionados.

## Pruebas

- `alert-email-dispatcher.test.ts`: clave idempotente, escaping HTML, enlace
  interno, límite de elegibilidad verificada, fallos/reintentos y proveedor
  configurable.
- `worker-phase2-production.test.ts`: cron de correos inactivo por defecto y
  condicionado a la bandera explícita.
- `searchAlertEmailMigration.test.ts`: elegibilidad, limpieza de cola histórica
  y grants de la RPC.

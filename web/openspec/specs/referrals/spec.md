# Captación de usuarios por referidos — Fase 3

> **Decisión del dueño (2026-11-03):** se aprobó atribuir nuevas cuentas a un
> agente cuando se crean mediante un código activo. La atribución de cuenta se
> implementa por separado; visitas, contactos atribuidos y comisiones siguen
> pausados mientras se cierran sus controles y reglas económicas.

## Capacidades activas y pausadas

La decisión del dueño autoriza la atribución de altas nuevas. Los efectos
secundarios que no forman parte de esa decisión permanecen suspendidos:

- El dashboard MUST NOT consultar visitas, contactos atribuidos ni comisiones.
- La aplicación MUST quitar `ref` de la URL conservando los demás parámetros y
  hash. Puede conservar temporalmente un código validado en `sessionStorage`
  para registro por correo o retorno Google en la misma pestaña; MUST NOT
  enviarlo en formularios de contacto.
- La atribución de altas por correo MUST resolverse dentro del trigger de Auth.
  Para Google, el callback autenticado MUST invocar la RPC de atribución, que
  valida en servidor la antigüedad de la cuenta, el proveedor Google, el estado
  activo del enlace y la elegibilidad KYC/rol del agente. Metadata editable del
  navegador nunca identifica directamente al agente.
- El endpoint público de contacto MUST aceptar solo los campos del formulario y
  MUST NOT enviar el código de captación al RPC de contactos. El referido se
  utiliza únicamente durante el flujo de creación de cuenta.
- Un enlace existente marcado `active=false` MUST permanecer pausado; una
  operación de creación/recuperación MUST NOT reactivarlo como efecto lateral.
- Las visitas y comisiones MUST NOT activarse por crear una atribución de alta.
- No se borran códigos, contactos atribuidos, visitas, tablas ni migraciones ya
  existentes ni se atribuyen cuentas existentes retroactivamente.

## Purpose
Define cómo atribuir nuevas cuentas creadas desde un enlace de agente y cómo
mostrar al agente los conteos agregados disponibles. El alcance activo es la
captación de cuentas. Las visitas, contactos referidos, oportunidades y
comisiones no forman parte del flujo activo; los planes pagados solo podrán
contarse cuando exista un sistema de suscripciones y pagos verificados.

## Requirements

### Requirement: Generación de códigos únicos
El sistema MUST permitir que cada agente verificado obtenga un único código
personal para captar nuevas cuentas.

#### Scenario: Agente verificado obtiene su enlace
- GIVEN un usuario autenticado con rol `agent` y KYC `verified`
- WHEN abre su panel privado
- THEN el sistema MUST generar o recuperar un código único `AG-XXXXXXXX`
- AND MUST permitir copiar un enlace directo para compartir
- AND MUST rechazar la operación para otros roles o agentes sin KYC vigente

#### Scenario: Un enlace pausado no se reactiva al recuperar el código
- GIVEN un enlace propio del agente marcado `active=false`
- WHEN la RPC de provisión/recuperación se invoca durante la pausa del programa
- THEN MUST rechazar la solicitud y mantener el enlace inactivo
- AND MUST NOT cambiar `active` a `true` mediante `ON CONFLICT`

---

### Requirement: Atribución inmutable al crear una cuenta

- GIVEN una cuenta nueva creada desde el enlace de un agente
- WHEN Supabase Auth inserta la cuenta
- THEN el servidor MUST resolver el código activo a un agente elegible `agent`
  o `admin` con KYC `verified`
- AND MUST guardar como máximo una atribución inmutable para esa cuenta
- AND MUST ignorar códigos inexistentes, pausados o de perfiles no verificados
- AND MUST asignar siempre el rol `buyer` desde el trigger, ignorando cualquier
  rol enviado en `user_metadata`
- AND MUST NOT aceptar un `agent_id` del navegador
- AND anónimos y usuarios autenticados MUST NOT leer ni mutar filas de atribución
- AND el código MUST NOT asociarse a contactos ni generar una comisión

#### Scenario: Registro por correo desde un enlace activo
- GIVEN una persona nueva que llegó con `?ref=AG-XXXXXXXX`
- WHEN confirma el formulario de registro por correo
- THEN la app MUST conservar el código solo hasta enviar el registro
- AND el trigger MUST crear la atribución y guardar el rol de perfil como `buyer`
- AND la app MUST limpiar el código local después de que Auth acepte la solicitud

#### Scenario: Código inválido o no elegible
- GIVEN un código inválido, pausado o de un perfil sin KYC verificado
- WHEN se crea una cuenta
- THEN la cuenta MUST crearse sin atribución y sin bloquear el registro

#### Scenario: Registro nuevo con Google desde un enlace de agente
- GIVEN una persona nueva que abrió un enlace `?ref=AG-XXXXXXXX` en el mismo
  navegador y mantiene el código validado en `sessionStorage`
- WHEN Google crea la cuenta y la persona vuelve a `/auth/callback`
- THEN el callback MUST enviar el código guardado a una RPC autenticada
- AND la RPC MUST atribuir solo cuentas Google con `created_at` dentro de los
  últimos 15 minutos y perfil `buyer`
- AND la RPC MUST resolver el código a un enlace activo de un perfil elegible
  `agent`/`admin` con KYC verificado y MUST rechazar la autoatribución
- AND una cuenta ya existente, un enlace pausado o una RPC fallida MUST NOT
  bloquear el inicio de sesión ni crear una atribución
- AND la aplicación MUST limpiar el código cuando la RPC responda sin error y
  conservarlo si la RPC falla para permitir reintentar dentro de la ventana

#### Scenario: Inicio de sesión con Google de una cuenta existente
- GIVEN una cuenta Google creada hace más de 15 minutos
- WHEN la persona inicia sesión desde una pestaña que tiene un código referido
- THEN la RPC MUST rechazar la atribución y MUST NOT modificar el registro previo

---

### Requirement: Atribución de visitas (Tracking) — pausada
Esta capacidad permanece desactivada hasta aprobar consentimiento, límites de
frecuencia, retención y controles de abuso. La captura de un código para una
posible alta no equivale a una visita atribuida y MUST NOT activar el tracking.

#### Scenario: Visitante entra mediante un enlace de referido
- GIVEN una URL con el parámetro `ref=AG-XXXXXXXX`
- WHEN la aplicación se carga en el navegador del visitante
- THEN la app MUST conservar el código con formato válido en `sessionStorage`
  para el flujo de alta por correo o el retorno de Google
- AND MUST NOT llamar una RPC ni registrar una visita atribuida
- AND MUST retirar solo el parámetro `ref` preservando ruta, otros parámetros y hash
- AND MUST limpiar el código al aceptar Auth el registro por correo o cuando la RPC de Google responda sin error
- AND MUST conservar el código si falla la RPC de Google para permitir reintentar

#### Scenario: Agente consulta el alcance de su enlace
- GIVEN un agente verificado con enlace activo
- WHEN abre su panel
- THEN MUST NOT mostrar métricas de visitas ni de contactos referidos
- AND MUST mostrar únicamente conteos agregados de cuentas atribuidas y, cuando los pagos estén habilitados, de cuentas con plan pagado
- AND MUST impedir que un usuario consulte los conteos de otro agente

---

### Requirement: Conversión de contactos atribuidos — pausada
La atribución de contactos permanece desactivada. La implementación de atribución
de altas no la reactiva ni debe enlazar el código de captación con formularios
de contacto.

#### Scenario: Visitante atribuido envía un formulario de contacto
- GIVEN un visitante con un código activo de agente (`AG-XXXXXXXX`) en su sesión
- WHEN rellena y envía el formulario de contacto para cualquier propiedad
- THEN el flujo normal de contacto MUST funcionar sin atribuirlo al agente
- AND MUST NOT enviar ni guardar el código de captación con el contacto
- AND MUST NOT bloquear el envío de contacto por tener un código de captación

#### Scenario: Visitante sin atribución envía contacto
- GIVEN un visitante con o sin código de captación en su sesión
- WHEN envía el formulario de contacto
- THEN MUST guardar el contacto sin atribución de agente (`referral_id` nulo y procedencia orgánica)

---

### Trabajo futuro: oportunidades y comisiones

El panel activo no registra oportunidades, contactos referidos ni comisiones.
Estos módulos requieren alcance, consentimiento, reglas económicas y controles
de auditoría aprobados antes de especificarse e implementarse. No deben inferirse
como capacidades disponibles a partir de esta especificación de captación.

### Requirement: Prevención de fraude
El sistema SHOULD evitar la auto-atribución o registros duplicados maliciosos.

#### Scenario: Usuario intenta auto-referirse
- GIVEN un usuario autenticado con su propio código de agente
- WHEN intenta acceder a la web utilizando su propio enlace de referido
- THEN el sistema MUST ignorar la atribución para evitar auto-referidos en conversiones de su propia cuenta

### Requirement: Privacidad y acceso a métricas de captación

#### Scenario: Agente consulta su dashboard
- GIVEN un agente autenticado y verificado
- WHEN consulta sus métricas de captación
- THEN la RPC protegida MUST identificar al agente desde la sesión autenticada y devolver solo sus conteos agregados
- AND MUST incluir estados de carga, error, vacío y reintento en la interfaz

#### Scenario: Otro agente intenta consultar datos privados
- GIVEN un agente autenticado
- WHEN solicita métricas de otro agente
- THEN el sistema MUST denegar la lectura mediante autorización del servidor

### Estado de despliegue

La atribución de altas y el panel de conteos agregados están activos en
producción. Este estado no autoriza aplicar migraciones adicionales: cualquier
cambio de esquema futuro debe seguir el flujo de migraciones y despliegues del
repositorio.

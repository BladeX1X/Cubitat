# Directorio de profesionales del hogar

## Propósito

Permitir que propietarios y negocios publiquen servicios para vivienda y que
visitantes descubran profesionales por categoría y zona. La publicación es un
listado comercial moderado; no certifica licencias, identidad profesional ni
calidad del trabajo.

## Requisitos

### Encabezado coherente con Comprar
- El encabezado principal de Servicios y Materiales MUST usar las mismas
  dimensiones que Comprar/Rentar: 64 px de altura mínima en escritorio y 50 px
  hasta 768 px, con el mismo tamaño de logotipo y controles en el modo compacto.

### Ubicación con privacidad para publicar servicios

- El formulario de alta/edición comparte el marco de publicación con Comprar y
  Materiales, y permite marcar opcionalmente un punto en el mapa.
- La base guarda la coordenada exacta en una tabla privada accesible únicamente
  al propietario autenticado; el catálogo solo recibe una coordenada pública
  redondeada a una cuadrícula de 0.005 grados.
- El propietario recupera su punto exacto mediante `get_my_home_service_providers`
  y puede moverlo o quitarlo al editar. Una ficha pública usa la referencia
  redondeada y un círculo de 1 km de diámetro; si no hay punto, conserva el mapa
  provincial existente.

### Listado y detalle públicos

- **WHEN** una persona abre el directorio público de servicios
- **THEN** el encabezado muestra el título sin accesos directos para publicar
  un servicio ni administrar perfiles propios
- **AND** esas acciones se encuentran en el flujo universal de publicación y
  el centro de cuenta, respectivamente

- Las tarjetas MUST compartir el marco, ancho máximo centrado de 72 rem,
  cuadrícula con columnas desde 320 px y proporción de imagen 16:9 con Comprar y
  Materiales. Las acciones quedan alineadas al borde inferior de cada tarjeta.
- Con más de una foto, la tarjeta MUST mostrar flechas y puntos accesibles para
  navegar la galería; con una foto no muestra controles. La portada conserva
  prioridad de carga y las demás imágenes son diferidas.

- **WHEN** una persona filtra el directorio desde escritorio o móvil
- **THEN** la barra usa el estilo compacto de los filtros de Comprar
- **AND** en escritorio la búsqueda y los selectores usan Source Sans 3 a 14 px, con el mismo peso que los controles equivalentes de Comprar
- **AND** aplica los cambios al catálogo sin recargar ni navegar
- **AND** móvil ofrece una hoja de filtros con opción para limpiar y el total
  actualizado de resultados
- **AND** reutiliza `MarketplaceCatalogHeader` con Materiales: filtros primero;
  debajo, título, descripción y total de profesionales, sin botones duplicados
  de publicación o gestión en el catálogo

- **WHEN** un visitante abre el directorio o filtra por texto,
  categoría/provincia/municipio
- **THEN** solo ve perfiles con estado `published`
- **AND** el filtrado y la paginación se ejecutan en la base de datos y el total
  mostrado representa todas las coincidencias
- **AND** la respuesta pública no incluye datos privados de cuenta ni estados
  internos de moderación
- **AND** la ficha muestra categoría, descripción, zonas de cobertura, galería,
  fecha de actualización y formas de contacto públicas elegidas por el proveedor
- **AND** al abrir una ficha desde el directorio o al volver a ella con el
  historial del navegador, muestra carga antes de consultar; “Servicio no
  disponible” solo aparece después de una respuesta correcta sin perfil

### Publicación y edición

#### Scenario: Mostrar el total de perfiles después de completar la carga
- GIVEN una cuenta que puede tener perfiles remotos y borradores locales
- WHEN se abre Mis servicios
- THEN si existe una copia guardada para el UID actual MUST mostrarla de inmediato
- AND MUST actualizarla desde el servidor en segundo plano sin un aviso de copia en pantalla
- AND una copia de otra cuenta MUST NOT mostrarse
- AND la carga de borradores locales MUST NOT ocultar perfiles ya disponibles
- AND si no existe copia ni perfil, el contador MUST permanecer cargando hasta resolver ambas fuentes
- AND MUST NOT mostrar cero ni un estado vacío antes de confirmar que no hay perfiles ni borradores

- **GIVEN** un usuario autenticado
- **WHEN** crea un perfil profesional
- **THEN** queda `pending_review` y no aparece en el directorio público
- **AND** el propietario solo puede editar su propio perfil
- **AND** el propietario puede eliminar su propio perfil tras confirmar que el
  borrado es irreversible; la autorización MUST comprobarse mediante RLS
- **AND** las fotos propias sin referencias MUST eliminarse después de borrar
  el perfil, sin impedir que el perfil ya eliminado desaparezca si Storage falla
- **AND** cambios sustanciales a un perfil público vuelven a revisión

#### Scenario: Mostrar cambios offline solo cuando difieren del perfil
- GIVEN un perfil propio y una edición local guardada en este dispositivo
- WHEN Mis servicios compara la edición con la última versión recibida del servidor
- THEN MUST indicar cambios pendientes solo si cambian campos del perfil, fotos o el usuario pidió enviar al recuperar conexión
- AND MUST ignorar la posición del paso y las URLs firmadas temporales de la galería
- AND un autoguardado idéntico MUST NOT habilitar la reanudación ni mostrarse como pendiente

#### Scenario: Guardar únicamente cambios de una edición y retirar el borrador tras el envío
- GIVEN un perfil propio abierto en el formulario de edición
- WHEN el perfil termina de cargarse sin cambios
- THEN MUST NOT crear un borrador local de edición
- WHEN el propietario cambia campos y el envío termina correctamente
- THEN el sistema MUST retirar el borrador local de edición
- AND MUST NOT recrear ese borrador por un autoguardado pendiente o un cambio de estado posterior al éxito
- WHEN falla el envío
- THEN el formulario MUST reanudar el autoguardado para conservar los cambios y permitir reintentar

Mientras las fotos se preparan, el formulario bloquea el envío y no crea ni
actualiza el perfil antes de completar el lote.

#### Scenario: Guardar y reanudar borradores de servicio
- GIVEN un usuario autenticado completa uno o más perfiles sin enviarlos
- WHEN guarda manualmente un borrador
- THEN el sistema MUST guardarlo en el dispositivo asociado a su usuario
- AND MUST conservar los campos, el paso actual y las fotos seleccionadas
- AND Mis perfiles MUST permitir reanudar y eliminar cada borrador por separado
- WHEN el usuario elige «Salir sin guardar» después de guardar
- THEN MUST conservar exactamente la última instantánea guardada
- AND MUST descartar los cambios posteriores a esa instantánea
- AND MUST NOT alterar perfiles remotos

### Moderación

- **WHEN** un administrador con AAL2 aprueba, rechaza o pausa un perfil
- **THEN** se registra actor, fecha y motivo cuando corresponda
- **AND** un usuario sin rol y nivel de autenticación requeridos no puede moderar

#### Scenario: Revisar una cola extensa de perfiles
- GIVEN hay más de cien perfiles pendientes y perfiles publicados
- WHEN el administrador abre Revisión de profesionales
- THEN la cola MUST recuperar todos los perfiles pendientes en páginas estables de cien filas
- AND MUST cargar como máximo los cien perfiles publicados más recientes por separado
- AND MUST NOT permitir que perfiles publicados recientes desplacen solicitudes pendientes antiguas
- AND MUST ordenar el resultado combinado por fecha de recepción más reciente

### Accesibilidad y conectividad

- Las páginas deben ser utilizables en móvil, por teclado y con lector de
  pantalla; contemplan carga, error, estado vacío y reintento.
- En dispositivos táctiles, los botones del encabezado, filtros, acciones del
  directorio, paginación y mapa MUST ofrecer objetivos de al menos 48×48 px; los
  campos de texto móviles MUST usar fuente de al menos 16 px.
- Al abrir “Mostrar mapa” en escritorio, filtros y resultados permanecen en una
  columna izquierda y el mapa aparece simultáneamente a la derecha, como en
  Comprar/Rentar; en móvil el mapa ocupa la pantalla y se puede cerrar. El
  acceso al mapa queda en un botón flotante fijo, accesible al desplazarse por
  el directorio; al abrirlo en móvil, el propio mapa ofrece el cierre.
- Los filtros se presentan con el patrón visual de Comprar. Hasta 768 px se
  muestra búsqueda y un botón de filtros que abre una hoja inferior con
  categoría, provincia y municipio; cambiar filtros actualiza la consulta
  actual, y la hoja permite limpiar o volver a resultados. En escritorio se
  muestran búsqueda y filtros en la barra compacta, con cualquier
  desbordamiento contenido dentro de la barra sticky. En viewports de hasta
  620 px el encabezado se desplaza con la página y la búsqueda sticky permanece
  a 8 px del borde superior, visible y sin quedar cubierta. Entre 621 y 768 px,
  el encabezado de dos filas permanece sticky y la barra queda debajo a 104 px.
- Aplicar, cambiar o limpiar filtros actualiza los resultados en la misma vista,
  sin recargar el documento. Durante la consulta, la barra y el mapa permanecen
  montados; los resultados visibles se conservan hasta que llega la respuesta
  nueva y el estado de carga accesible no reemplaza la cuadrícula ni desplaza el
  catálogo.
- Al volver al directorio, muestra inmediatamente la última página pública sin
  filtros desde memoria y la actualiza en segundo plano. La caché está aislada
  por filtros/página, dura hasta 45 minutos y no persiste ni habilita lectura
  offline; las URLs firmadas de fotos duran una hora.
- Después de su primera visita en la sesión actual, el directorio permanece
  montado mientras se navega entre catálogos. Al reactivarlo, conserva la
  cuadrícula y refresca los datos en segundo plano; reutiliza las URLs de fotos
  si `updatedAt` no cambió y las firmas siguen vigentes. Al salir cierra el mapa
  y descarta una ficha de detalle abierta.
- Los resultados muestran una página numerada a la vez, con navegación anterior,
  siguiente y por número; cambiar filtros vuelve a la página 1.
- La API secundaria de consulta privada sigue exigiendo sesión y RLS para
  `home_service_inquiries`; el formulario principal de contacto público usa
  `marketplace_contact_leads` tras Turnstile.
- En móvil, la acción flotante para abrir el mapa permanece por encima de la
  navegación inferior y no intercepta sus controles.
- Las reglas visuales de Resultados MUST quedar aisladas del control compartido
  para preservar esa posición móvil.
- Si falla la carga inicial del estilo del mapa, se puede reintentar desde el
  mismo panel sin cerrar el mapa ni abandonar los filtros del directorio.
- La consulta cartográfica firma únicamente la portada por perfil, agrupando
  firmas de Storage por página y sin transformación individual. Las tarjetas
  filtradas por puntos o grupos deben conservar sus fotos visibles.
- Si el resultado cartográfico coincide con perfiles de la página cargada, la
  interfaz reutiliza sus URLs firmadas; los perfiles fuera de esa página usan
  la portada firmada por la consulta del mapa.
- El directorio firma las fotos de la galería para permitir recorrerlas en la
  tarjeta; Favoritos firma solo la portada y la ficha firma la galería completa
  al abrirse. Las tarjetas cargan imágenes bajo demanda, con prioridad para las
  primeras fotos visibles y fallback accesible. Favoritos sigue solicitando a
  Storage una miniatura firmada de 420×192, recorte `cover`, calidad 65. La
  ficha y la galería del propietario MUST seguir sirviendo originales. Las URLs firmadas
  privadas MUST conservarse sin reescritura.
- El formulario permite seleccionar varias fotos de trabajos en una sola
  operación, hasta 10 por perfil; valida JPEG/PNG/WebP y 5 MiB por archivo,
  comprime en el navegador a WebP de hasta 800×800 px y calidad 0.70, y muestra
  miniaturas removibles en el orden seleccionado con la primera como portada.
- Las fotos nuevas se guardan en `home-service-photos`, bucket privado, y solo
  se pueden consultar públicamente cuando una fila publicada las referencia.
  Si la preparación falla no agrega parte del lote; una carga parcial limpia
  los objetos nuevos y permite reintentar sin perder la selección.
- Si el guardado del perfil devuelve un rechazo definitivo `42501`, elimina
  solo los objetos nuevos que aún no están referenciados y conserva la selección
  para reintentar. Si la respuesta es ambigua, conserva los objetos y pide
  revisar Mis perfiles antes de abandonar el formulario. Un reintento dentro del
  mismo formulario MUST conservar el ID del perfil y reutilizar las rutas de las
  fotos ya cargadas. Si el primer INSERT se confirmó pero se perdió su respuesta,
  el conflicto de clave primaria MUST actualizar el borrador del mismo propietario
  en vez de crear una segunda fila. La inserción concede al propietario permiso
  de columna para ese ID estable, conserva los permisos mínimos de las demás
  columnas y sigue limitada por RLS al dueño autenticado y estado pendiente. Un
  fallo de red al retirar fotos antiguas no
  convierte un guardado ya confirmado en fallo.
- Las galerías heredadas con rutas privadas de tres segmentos se firman desde
  `home-service-profiles`; las rutas nuevas de dos segmentos se firman desde
  `home-service-photos`. La firma es temporal y conserva el orden de galería;
  las rutas inválidas o los objetos no disponibles no se presentan como fotos.
- Ambos buckets conservan una lectura pública acotada a rutas referenciadas por
  un perfil publicado; las rutas antiguas también permiten lectura privada al
  propietario autenticado y a moderación con AAL2. El bucket antiguo no admite
  cargas nuevas.
- Los enlaces HTTPS heredados se conservan al editar; no se aceptan como
  imágenes nuevas. Las URLs firmadas son temporales y nunca se guardan en la
  fila del perfil.
- Las políticas privadas de Storage no requieren conceder a `anon` o
  `authenticated` acceso directo a `owner_id`; las comprobaciones públicas y de
  limpieza usan funciones `SECURITY DEFINER` con permisos mínimos.
- El teléfono o WhatsApp se consulta en el Worker al pulsar explícitamente la
  acción del canal; el catálogo nunca los incluye y el Worker limita intentos
  por IP. La interfaz inicia la acción directamente y muestra un error
  recuperable si no se puede abrir.
- Las tarjetas reutilizan los CTA y destinos de Comprar: “Contactar” abre una
  llamada y “Consultar” abre WhatsApp sin modal intermedio. El contacto nunca
  aparece en la respuesta del catálogo; el Worker limita intentos por IP. Si el
  canal falta, se abre la ficha y se puede usar el formulario público protegido
  con Turnstile, que guarda un lead privado para el propietario.
- Si un perfil publicado no declara teléfono ni WhatsApp, la interfaz explica
  cuál canal falta y conserva el formulario de consulta; no presenta el caso
  como un fallo de red ni como un perfil inexistente.
- Una persona autenticada puede guardar o quitar perfiles publicados desde las
  tarjetas y la ficha; sus Servicios guardados aparecen en Favoritos junto con
  sus propiedades y materiales. Los visitantes sin sesión reciben el flujo
  compartido de inicio de sesión. En DEV, las escrituras pasan por la lista
  explícita del Worker proxy y quedan limitadas además por RLS al usuario dueño.
- Las reseñas permanecen ocultas temporalmente en la ficha pública. Esta pausa
  afecta solo a la presentación; no borra perfiles, opiniones, ni cambia el
  módulo de reseñas o su esquema.

### Detalle y acciones del anuncio

- La ficha reutiliza `MarketplaceListingDetail` con Materiales: barra compacta
  de navegación/acciones, breadcrumb, hero de dos columnas y galería con
  flechas y puntos cuando hay varias fotos. En móvil el hero se apila y las
  acciones quedan en iconos accesibles.
- Las secciones adaptadas al perfil incluyen información del servicio,
  descripción, categoría, fecha de actualización y área de servicio. El panel
  lateral conserva el formulario de consulta del servicio y comparte con Comprar
  la jerarquía visual del contacto: encabezado, fecha, etiqueta, campo de mensaje
  y CTA, con texto propio del profesional.
- «Contactar» y «Consultar» conservan los botones y destinos por canal de
  Comprar. La llamada/WhatsApp se inicia sin modal ni Turnstile intermedio; el
  Worker aplica límite por IP y Turnstile sigue protegiendo el formulario de
  consulta escrita.
- «Compartir» usa el panel del dispositivo y copia el enlace como alternativa.
- El formulario público de lead permanece visible en la ficha, en una columna
  lateral pegajosa en pantallas grandes.
- «Guardar» en DEV permite añadir o quitar perfiles publicados desde tarjetas
  y ficha. Los guardados aparecen en Favoritos junto con propiedades y
  materiales; los perfiles privados no se guardan ni se muestran.
- Las tarjetas priorizan las dos primeras imágenes visibles y cargan las demás
  de forma diferida y asíncrona. URLs de Unsplash usan parámetros de miniatura;
  fuentes externas distintas conservan su URL y muestran un reemplazo visual si
  la carga falla.
- Las acciones de moderación no se presentan como acciones públicas del perfil.

### Compartir en escritorio y móvil
- GIVEN una ficha pública de servicio abierta en escritorio o móvil
- WHEN la persona selecciona «Compartir»
- THEN escritorio MUST copiar el enlace y móvil MUST conservar el panel nativo si está disponible.

### Requirement: Reportes y destacados en perfiles de servicio
Las fichas públicas MUST permitir reportar un perfil publicado mediante el Worker y mostrar al final perfiles con beneficio profile_featured vigente.

#### Scenario: Abrir reporte de servicio
- GIVEN un perfil de servicio publicado
- WHEN la persona selecciona «Informar sobre un problema»
- THEN el formulario de reporte se abre en un diálogo modal accesible, adaptado al servicio
- AND el bloque informativo y el botón de apertura conservan el diseño de reporte de Comprar
- AND se puede cerrar con Escape, el botón de cierre o pulsando el fondo

#### Scenario: Enviar reporte de servicio
- GIVEN el diálogo modal de reporte para un perfil de servicio publicado
- WHEN el visitante completa motivo y Turnstile
- THEN el reporte se guarda para la cola de Moderación sin escribir directamente desde el navegador

#### Scenario: Servicios destacados
- GIVEN existen perfiles publicados con profile_featured vigente
- WHEN se abre un perfil de servicio
- THEN la ficha muestra hasta tres perfiles destacados al final y excluye el actual

### Requirement: Visor de fotos y mapa del perfil
La ficha pública de servicio MUST ofrecer botones Fotos y Mapa sobre su galería,
con el mismo visor modal accesible que las fichas de propiedades y adaptado a
los datos de cobertura del perfil.

#### Scenario: Navegar fotos de un servicio
- GIVEN un perfil publicado con una o más fotos
- WHEN el visitante abre Fotos
- THEN puede avanzar y retroceder por las fotos en un visor modal
- AND la imagen seleccionada coincide con la del carrusel de la ficha
- AND puede cerrar con Escape, el botón de cierre o pulsando el fondo

#### Scenario: Consultar cobertura de un servicio en el mapa
- GIVEN un perfil publicado que declara provincia y cobertura
- WHEN el visitante abre Mapa
- THEN el visor muestra una referencia geográfica de la provincia declarada
- AND informa que el mapa no es el domicilio ni un punto exacto de atención

### Requirement: Retorno tras enviar un perfil
- **WHEN** la persona termina de enviar un perfil desde «Publicar gratis»
- **THEN** el botón de éxito «Volver a mis perfiles» abre Mis servicios
- **AND** conserva el retorno al selector universal solo para salir del formulario sin publicar

### Requirement: Barra compartida y mapa del catálogo activo
Servicios MUST compartir con Comprar y Materiales las dimensiones del marco de
filtros; el botón de mapa MUST estar limitado al catálogo activo.

#### Scenario: Mantener paridad del marco de filtros
- GIVEN los catálogos de Comprar, Servicios y Materiales abiertos en escritorio
- WHEN se muestran sus barras de filtros
- THEN el marco comparte relleno, borde, radio y ancho útil
- AND los controles miden 40 px, o 48 px en dispositivos táctiles

#### Scenario: Ocultar el mapa fuera del catálogo activo
- GIVEN el directorio de Servicios sigue montado en segundo plano o hay una ficha abierta
- WHEN el usuario cambia a otra sección o abre la ficha
- THEN NO se muestra el botón flotante `Mostrar mapa`
- AND la ficha abre su mapa desde el botón `Mapa` de la galería

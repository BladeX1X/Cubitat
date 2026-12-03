# Proceso de Resultados

## Purpose
Define la experiencia de exploracion de propiedades en lista y mapa.

## Requirements

### Requirement: Encabezado uniforme de catálogos
- Comprar/Rentar y los directorios de Servicios/Materiales MUST compartir la
  misma altura mínima del encabezado principal: 64 px en escritorio y 50 px
  hasta 768 px. El tamaño del logotipo y de los controles táctiles también
  MUST coincidir en el modo compacto.
- En escritorio, la barra de filtros de Comprar/Rentar/Permutar MUST comenzar
  a 24 px del encabezado, igual que en Servicios y Materiales. Los espaciados
  compactos móviles MUST conservar sus reglas actuales.
- Los filtros de escritorio de Comprar, Servicios y Materiales MUST usar la
  misma familia Source Sans 3 y tamaño de 14 px; los valores seleccionados en
  listas MUST conservar el peso semibold de los botones equivalentes de Comprar.
- Los campos de búsqueda táctiles de Servicios y Materiales MUST conservar 16 px
  para evitar zoom automático al enfocarlos.

#### Scenario: Barras de filtros alineadas en escritorio
- GIVEN el usuario abre Comprar, Servicios o Materiales en un viewport ancho
- WHEN se renderiza la barra de filtros
- THEN las tres barras MUST quedar a la misma distancia vertical del encabezado
- AND los ajustes MUST NOT cambiar la separación móvil.

#### Scenario: Barra de filtros compacta en escritorio mediano
- GIVEN el usuario abre resultados en un viewport de 1021 a 1280 px
- WHEN la búsqueda incluye filtros activos
- THEN los controles de filtros y `Crear alerta` MUST permanecer en una sola fila
- AND los textos largos MUST recortarse dentro de su control sin ocultar el botón de alerta
- AND el diseño móvil MUST conservar su comportamiento actual.

### Requirement: Catalogo paginado
El sistema MUST mostrar resultados de propiedades filtradas en una lista clara y paginada.

- Las tarjetas MUST usar el marco visual compartido del catálogo, con el mismo
  ancho máximo centrado de 72 rem, columnas de al menos 320 px y proporción de
  imagen 16:9 que Servicios y Materiales.
- La cuadrícula MUST mantener alturas uniformes por fila y acciones alineadas
  al borde inferior en escritorio y móvil.
- Las acciones Contactar y Consultar MUST permanecer lado a lado en el pie de
  cada tarjeta.
- Las tarjetas de resultados y sus previews del mapa MUST ocultar temporalmente
  las etiquetas editoriales «Nuevo», «Destacado» y «Exclusivo».

#### Scenario: Etiquetas editoriales temporalmente ocultas
- GIVEN una propiedad incluye un valor editorial en `badge`
- WHEN aparece en una tarjeta de resultados o preview del mapa
- THEN MUST NOT mostrar las etiquetas «Nuevo», «Destacado» ni «Exclusivo»
- AND MUST conservar las etiquetas de tipo de inmueble y operación.

#### Scenario: Catálogo de propiedades centrado en escritorio
- GIVEN el usuario abre Comprar o Rentar con un viewport de al menos 1021 px
- WHEN la vista de lista está activa
- THEN el catálogo MUST mantenerse centrado y limitado a un ancho máximo de 72 rem
- AND las tarjetas MUST conservar una cuadrícula legible sin estirarse por todo el viewport
- BUT al abrir el mapa en escritorio el panel de resultados MUST poder ocupar el ancho disponible para la vista dividida

#### Scenario: Ver resultados
- GIVEN un usuario ejecuta una busqueda
- WHEN llega a `/resultados`
- THEN el sistema MUST mostrar total de propiedades, resumen, ordenamiento y tarjetas
- AND las tarjetas de cada cuadrícula MUST conservar la misma altura y alinear las acciones al borde inferior, aunque varíe el número de características
- AND MUST paginar resultados cuando excedan el tamano de pagina
- AND MUST mostrar estado vacio cuando no haya coincidencias

#### Scenario: Tarjeta interactiva en resultados
- GIVEN una propiedad aparece en la lista
- WHEN el usuario pulsa el area principal de la tarjeta
- THEN el sistema MUST navegar al detalle de esa propiedad
- AND los botones de carrusel, favorito y contacto MUST manejar su accion sin abrir detalle accidentalmente

#### Scenario: Estado de carga de resultados
- GIVEN el sistema esta cargando propiedades
- WHEN la pantalla de resultados se renderiza
- THEN MUST mostrar skeletons o estado de carga estable
- AND MUST evitar layout shift excesivo al llegar los datos
- AND el contenedor principal MUST reservar al menos el alto visible bajo la cabecera para mantener el footer fuera del viewport durante transiciones de carga
- AND los controles tactiles de busqueda, limpieza y carrusel MUST conservar un area minima de 48x48 px en dispositivos tactiles
- AND en pantallas tactiles, los controles accionables MUST ofrecer objetivos de al menos 48x48 px y aproximadamente 8 px de separacion cuando son adyacentes
- AND los campos de texto en movil MUST usar un tamano de fuente de al menos 16 px para evitar zoom inesperado al enfocar
- AND una propiedad sin portada MUST usar un fallback local inmediato en vez de iniciar una descarga remota generica

### Requirement: Ordenamiento
El sistema MUST permitir ordenar resultados sin perder filtros activos.

#### Scenario: Cambiar orden
- GIVEN un usuario esta en resultados
- WHEN selecciona relevancia, menor precio, mayor precio o mayor superficie
- THEN el sistema MUST reordenar las propiedades visibles
- AND MUST volver a la primera pagina
- AND MUST mantener filtros y URL de busqueda

### Requirement: Vista de mapa movil
El sistema MUST ofrecer una vista de mapa en movil sin abandonar la pagina de resultados.

#### Scenario: Alternar lista y mapa
- GIVEN un usuario en viewport movil
- WHEN pulsa el control `Mapa`
- THEN el sistema MUST ocultar la lista
- AND MUST mostrar el mapa con clusters, pines y acciones flotantes
- AND el usuario MUST poder volver a `Lista`

#### Scenario: Seleccionar cluster y pin (movil)
- GIVEN el mapa movil muestra clusters
- WHEN el usuario toca un cluster o su numero
- THEN el sistema MUST acercar el mapa a ese grupo
- AND si el acercamiento divide el grupo en clusters hijos MUST conservar la selección y resaltarlos
- AND MUST mantener el carrusel de las propiedades seleccionadas mientras el usuario acerca el mapa
- AND cuando el usuario toca un pin MUST mostrar carrusel de preview inferior
- AND tocar un pin MUST permanecer en `/resultados`
- AND solo tocar una card del carrusel MUST navegar al detalle

#### Scenario: Seleccionar cluster y pin (desktop)
- GIVEN el panel desktop de mapa muestra clusters y pines
- WHEN el usuario pulsa un cluster
- THEN el sistema MUST mostrar solo las propiedades del cluster en la lista
- WHEN el usuario pulsa un pin
- THEN el sistema MUST resaltar esa card en la lista y hacer scroll
- AND MUST NO navegar al detalle
- AND si no hay pin seleccionado MUST mostrar todas las propiedades del area visible

#### Scenario: Modulo de mapa aislado
- GIVEN la vista de mapa movil esta activa
- WHEN ocurre un error dentro del modulo de mapa o preview
- THEN el resto de resultados SHOULD permanecer desacoplado funcionalmente
- AND la lista MUST poder seguir funcionando al volver a `Lista`

#### Scenario: Boton GPS no requerido
- GIVEN el mapa movil muestra acciones flotantes
- WHEN el usuario ve el bottom bar
- THEN el sistema MUST mostrar `Mostrar lista` y acciones de alerta cuando existan
- AND NO MUST mostrar boton GPS si la fase actual no lo requiere

#### Scenario: Acciones de resultados no cubren las tarjetas en móvil
- GIVEN el usuario está en la lista de resultados en un viewport móvil
- WHEN aparecen los controles `Mostrar mapa` y `Crear alerta`
- THEN MUST ubicarse en el flujo de la página antes del catálogo
- AND MUST NOT cubrir tarjetas ni controles de paginación mientras se desplaza

#### Scenario: Resultados en un viewport estrecho
- GIVEN el usuario abre `/resultados` con un viewport de 320 a 400 px de ancho
- WHEN se muestran el encabezado, las tarjetas y la paginación
- THEN el documento MUST NOT tener desbordamiento horizontal
- AND los controles MUST conservarse visibles y utilizables

#### Scenario: Barra de búsqueda móvil al desplazarse
- GIVEN el usuario está en `/resultados` en un viewport móvil
- WHEN desplaza la página y el encabezado global sale del viewport
- THEN la barra de filtros MUST quedar fija cerca del borde superior
- AND MUST NOT reservar un espacio para un encabezado que ya no está visible

#### Scenario: Filtros móviles en un viewport estrecho
- GIVEN el usuario abre `/resultados` con un viewport de 320 px de ancho
- WHEN abre y cierra la hoja de filtros
- THEN MUST poder usar los filtros sin desbordamiento horizontal
- AND los controles internos y las acciones inferiores MUST permanecer dentro del panel
- AND las tarjetas de resultados MUST seguir visibles al cerrar los filtros

### Requirement: Crear alerta desde resultados
El sistema MUST permitir crear alertas desde la barra de filtros y desde acciones del mapa.

#### Scenario: Crear alerta autenticado
- GIVEN un usuario autenticado con filtros activos
- WHEN pulsa `Crear alerta`
- THEN el sistema MUST guardar los filtros actuales como alerta
- AND MUST mostrar confirmacion visible

#### Scenario: Crear alerta anonimo
- GIVEN un usuario sin sesion con filtros activos
- WHEN pulsa `Crear alerta`
- THEN el sistema MUST guardar temporalmente los filtros
- AND MUST abrir login
- AND despues de iniciar sesion MUST crear la alerta pendiente o mostrar error recuperable

### Requirement: Verificacion canonica de anunciantes
El sistema MUST mostrar y filtrar agentes y vendedores verificados usando las
proyecciones canonicas del backend.

#### Scenario: Mostrar la insignia de agente verificado
- GIVEN una propiedad publicada pertenece a un perfil con rol `agent`
- AND el perfil tiene KYC `verified`
- WHEN la propiedad aparece en resultados
- THEN la tarjeta MUST mostrar la insignia de verificacion
- AND un buyer, un agente no verificado o un identificador local MUST NOT
  obtener la insignia

#### Scenario: Contador al activar Solo verificados
- GIVEN la ruta de resultados tiene un encabezado SEO con el total general
- AND se activa el filtro `Solo verificados`
- WHEN se muestran las propiedades que cumplen la verificación canónica
- THEN el encabezado MUST mostrar el total filtrado que coincide con las tarjetas
- AND MUST NOT conservar el total SEO general de la ruta

#### Scenario: Filtrar solo verificados
- GIVEN el usuario activa `Solo Verificados`
- WHEN el sistema filtra los resultados
- THEN MUST conservar unicamente propiedades marcadas por la proyeccion
  canonica de agentes o vendedores verificados
- AND el encabezado, el resumen de búsqueda y las acciones para ver resultados
  MUST mostrar la cantidad filtrada, no el total anterior al filtro

#### Scenario: Activar Solo verificados desde móvil
- GIVEN una persona abre la hoja `Filtros de búsqueda` en una pantalla de hasta 640 px
- WHEN activa `Solo verificados`
- THEN MUST filtrar los resultados usando la misma regla canónica que escritorio
- AND MUST mostrar el control con su estado accesible `aria-pressed`
- AND MUST reflejar el filtro activo en el resumen móvil y en el total visible

#### Scenario: Trust Score diferido
- GIVEN Trust Score no forma parte del alcance aprobado actual
- WHEN el usuario abre resultados, detalle o perfil de agente
- THEN el sistema MUST NOT mostrar puntuaciones, filtros ni badges de Trust Score
- AND MUST NOT calcular una reputacion con datos inventados o valores por defecto

### Requirement: Vista de mapa desktop (split view)
El sistema MUST ofrecer vista dividida mapa + lista filtrada en desktop sin overlay.

#### Scenario: Alternar mapa en desktop
- GIVEN un usuario en viewport >= 1021px
- WHEN pulsa `Mostrar mapa`
- THEN el sistema MUST mostrar mapa en columna derecha (sticky)
- AND MUST mantener la lista en columna izquierda
- AND el boton flotante MUST decir `Ocultar mapa`

#### Scenario: Boton flotante siempre visible
- GIVEN el usuario esta en viewport >= 1021px
- WHEN la lista o el mapa estan activos
- THEN el sistema MUST mostrar acciones flotantes (`Mostrar/Ocultar mapa`, `Crear alerta`)
- AND en modo mapa, el boton MUST decir `Ocultar mapa`

### Requirement: Estado vacio y SEO de resultados
El sistema MUST presentar estados vacios utiles para rutas SEO y busquedas sin coincidencias.

#### Scenario: Ruta SEO sin anuncios
- GIVEN una ruta SEO valida no tiene propiedades publicadas
- WHEN el usuario abre la pagina
- THEN el sistema MUST mostrar titulo e introduccion adecuados
- AND SHOULD ofrecer busquedas relacionadas
- AND MUST permitir limpiar o ampliar filtros
- AND la ilustracion decorativa MUST permanecer fuera del arbol accesible

### Requirement: Paginacion consistente
El sistema MUST mantener paginacion clara y accesible cuando hay multiples paginas.

#### Scenario: Cambiar pagina
- GIVEN existen mas resultados que el tamano de pagina
- WHEN el usuario cambia de pagina
- THEN el sistema MUST renderizar la pagina solicitada
- AND MUST desplazar el viewport al inicio de resultados
- AND MUST deshabilitar anterior o siguiente cuando no aplican

### Requirement: CSS exclusivo de resultados
El sistema SHOULD evitar cargar en la portada los estilos que solo usa la ruta de resultados.

#### Scenario: Abrir la portada
- GIVEN un usuario abre `/`
- WHEN se carga el CSS inicial
- THEN el navegador MUST cargar los estilos globales compartidos
- AND SHOULD NO descargar el chunk CSS exclusivo de resultados

#### Scenario: Abrir resultados
- GIVEN un usuario abre una ruta de resultados
- WHEN se resuelve el modulo lazy de `ResultsPage`
- THEN el navegador MUST cargar su chunk CSS exclusivo
- AND MUST conservar el layout responsive de una columna en movil

#### Scenario: Esperar el modulo lazy sin cambio de layout
- GIVEN un usuario abre directamente una ruta de resultados con red lenta
- WHEN `ResultsPage` y su CSS exclusivo todavia no han terminado de cargar
- THEN el fallback MUST usar estilos criticos incluidos en el CSS inicial
- AND MUST reservar la geometria responsive del catalogo
- AND MUST NO depender de clases definidas solo en `ResultsPage.css`

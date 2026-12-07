# Metadatos SEO y control de indexacion

## Purpose
Evitar metadatos heredados entre rutas SPA y excluir de buscadores los entornos
no canonicos y las paginas privadas.

## Requirements

### Requirement: Metadatos completos por navegacion SPA
El sistema MUST reemplazar titulo, descripcion, imagen, URL y tipo social cada
vez que cambia la pagina visible.

#### Scenario: Navegar desde una propiedad hacia una pagina privada
- GIVEN una propiedad definio descripcion, imagen, URL y tipo `article`
- WHEN el usuario navega dentro de la SPA hacia una pagina sin metadatos propios
- THEN el sistema MUST restaurar descripcion e imagen genericas de Cubitat
- AND MUST usar como URL la ruta actual sin query string ni fragmento
- AND MUST cambiar el tipo a `website`
- AND MUST NOT conservar datos de la propiedad anterior

#### Scenario: Una pagina proporciona una URL explicita con parametros
- GIVEN una pagina proporciona una URL absoluta con query string o fragmento
- WHEN el sistema actualiza los metadatos Open Graph
- THEN `og:url` MUST contener solamente el origen y pathname
- AND MUST NOT copiar parametros ni fragmentos

#### Scenario: Canonical de una ruta publica
- GIVEN el Worker entrega HTML de una ruta publica en el dominio canonico
- WHEN la URL contiene parametros de seguimiento o un fragmento
- THEN el documento MUST incluir un unico `link[rel="canonical"]`
- AND su `href` MUST contener solamente el origen y pathname de la ruta

### Requirement: Rutas no indexables
El Worker MUST excluir de indexacion entornos no canonicos y rutas privadas.

#### Scenario: Entorno de preview o staging
- GIVEN una solicitud llega a un host distinto de `cubitathome.com` y no es local
- WHEN el Worker entrega HTML desde assets o cache
- THEN la respuesta MUST incluir `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`

#### Scenario: Ruta privada en produccion
- GIVEN una solicitud llega al dominio canonico
- WHEN la ruta corresponde a cuenta, favoritos, publicaciones, edicion,
  moderacion, publicacion, callback o recuperacion
- THEN la respuesta MUST incluir `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`

#### Scenario: Respuesta de propiedad cacheada en staging
- GIVEN existe HTML de una propiedad en Cloudflare Cache
- WHEN staging sirve esa respuesta cacheada
- THEN el Worker MUST reaplicar las cabeceras actuales antes de responder

#### Scenario: Propiedad inexistente o no publica
- GIVEN una URL de detalle contiene un UUID valido
- WHEN Supabase no devuelve una propiedad publicada para ese UUID
- THEN el Worker MUST responder `404`
- AND MUST incluir `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`
- AND el HTML MUST NOT declarar una URL canonical

### Requirement: Descripción SEO de fichas públicas de propiedades
El HTML inicial de una ficha de propiedad publicada MUST incluir una descripción
específica del anuncio en la meta description, Open Graph y Twitter, coherente
con la descripción que establece la página cliente después de hidratarse.

#### Scenario: Abrir una ficha pública por URL
- GIVEN una URL canónica con el UUID de una propiedad publicada
- WHEN el Worker obtiene la ficha pública y devuelve el HTML inicial
- THEN `meta[name="description"]` MUST describir el anuncio y contacto directo
- AND `og:description` y `twitter:description` MUST tener el mismo contenido
- AND el contenido MUST limitar el texto del anunciante y normalizar espacios
- AND la respuesta MUST NOT conservar un `Content-Length` anterior al HTML reescrito
- AND MUST NOT exponer campos privados de contacto ni coordenadas exactas

### Requirement: URL canónica para fichas de propiedades
El Worker MUST redirigir las variantes antiguas de slug a la única ruta pública
canónica generada para el anuncio y MUST procesar metadatos solo de anuncios
publicados.

#### Scenario: Una URL histórica conserva un slug obsoleto
- GIVEN el UUID corresponde a un anuncio publicado
- AND el slug de la ruta no coincide con la combinación actual de tipo,
  operación y ubicación pública
- WHEN el Worker recibe la solicitud
- THEN MUST responder con redirección permanente a la ruta canónica actual
- AND MUST conservar parámetros de atribución de la query string

#### Scenario: Un anuncio ya no está publicado
- GIVEN el UUID de la ruta corresponde a un borrador, anuncio oculto o retirado
- WHEN el Worker consulta la ficha pública
- THEN MUST responder `404` sin metadatos específicos ni URL canonical

### Requirement: Sitemap limitado a contenido indexable
El sitemap MUST anunciar solamente rutas estaticas canonicas, propiedades
publicadas y landings SEO respaldadas por inventario publicado.

#### Scenario: Combinacion geografica sin publicaciones
- GIVEN ninguna propiedad publicada coincide con una operacion, provincia y
  municipio
- WHEN se genera `sitemap.xml`
- THEN esa landing MUST NOT aparecer en el sitemap

#### Scenario: Varias propiedades comparten una landing
- GIVEN dos o mas propiedades publicadas coinciden con la misma landing
- WHEN se genera `sitemap.xml`
- THEN la landing MUST aparecer una sola vez

#### Scenario: Regeneracion sin cambios de inventario
- GIVEN el inventario publicado y sus fechas de actualizacion no cambiaron
- WHEN se genera `sitemap.xml` en dias distintos o Supabase devuelve las filas
  en otro orden
- THEN el contenido generado MUST ser identico
- AND las rutas MUST estar ordenadas por URL canonica
- AND `lastmod` MUST provenir de una fecha real de actualizacion, no de la
  fecha de ejecucion del build

### Requirement: Indexación de landings de búsqueda con inventario
El Worker MUST conservar indexables las landings SEO que tengan publicaciones
vigentes y MUST excluir temporalmente las landings vacías.

#### Scenario: Landing SEO sin publicaciones vigentes
- GIVEN una ruta SEO válida para operación, tipo y zona
- AND ninguna publicación pública coincide con esos filtros
- WHEN el Worker sirve la landing
- THEN la respuesta MUST incluir `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`
- AND el HTML MUST NOT incluir `link[rel="canonical"]`

#### Scenario: Consulta del inventario no disponible
- GIVEN Supabase no responde o devuelve un error al revisar el inventario
- WHEN el Worker sirve una ruta SEO válida
- THEN el Worker MUST preservar el comportamiento indexable anterior

#### Scenario: Inventario territorial con municipio homónimo
- GIVEN una publicación está ubicada en un municipio distinto de la provincia
- AND el catálogo de municipios incluye un municipio homónimo de la provincia
- WHEN se generan las landings del sitemap
- THEN el sitemap MUST usar el municipio de la publicación y MUST NOT crear una ruta municipal para el nombre de la provincia

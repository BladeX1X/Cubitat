# ModerationReasonDialog

Diálogo reutilizable para pedir el motivo antes de rechazar, pausar u ocultar
un anuncio administrado.

## Comportamiento

- Sustituye los cuadros nativos del navegador por un `<dialog>` con nombre y
  descripción accesibles, foco en el campo de texto y cierre con Escape.
- Muestra el título del anuncio, explica que el motivo queda registrado y
  presenta «Cancelar» y la acción correspondiente.
- Exige cinco caracteres no blancos y limita el texto a 500 caracteres; el
  contador y la validación aparecen junto al campo.
- Mantiene el diálogo abierto y deshabilita sus acciones mientras se guarda la
  decisión.
- Para propiedades, permite rechazar, pausar y ocultar con un motivo registrado.
- Se reutiliza en las colas administrativas de Servicios y Materiales.

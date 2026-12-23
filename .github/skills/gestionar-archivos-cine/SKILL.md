---
name: gestionar-archivos-cine
description: Añade o actualiza sesiones del archivo cine. con sus carteles JPG/PNG y PDFs descargables en este sitio estático de GitHub Pages.
---

# Gestionar archivos de cine.

Usa esta skill cuando se pidan añadir o actualizar un cartel, una sesión o sus archivos descargables en este repositorio.

## Cómo funciona el sitio

- El sitio es estático y se publica con GitHub Pages. No tiene un servidor que pueda recibir subidas desde un formulario de administración.
- La rama final de publicación es `axpm-cine` y cumple el papel de `main` en este repositorio. Todo cambio de código, datos o carteles debe integrarse en `axpm-cine`; una rama de trabajo auxiliar no significa que esté publicado.
- Los archivos se guardan en `posters/`; los datos de cada sesión, en el array de `data/sessions.json`.
- La imagen del cartel es obligatoria y debe ser JPG/JPEG o PNG. El PDF es opcional. Usa el formato `AAAA-MM-mes` para ambos y conserva la misma base de nombre, por ejemplo `2026-11-noviembre.png` y `2026-11-noviembre.pdf`. Para eventos especiales, usa el mes de la sesión y el nombre del evento, por ejemplo `2026-12-navidad.png` y `2026-12-navidad.pdf`.
- Los archivos se publican al confirmar los cambios en GitHub. No crees un panel, credenciales, tokens ni un backend para subirlos.

## Añadir o actualizar una sesión

1. Revisa `data/sessions.json` y `posters/` para evitar duplicar o sobrescribir una sesión o archivo existente. Conserva los cambios ajenos.
2. Usa los archivos proporcionados por el usuario. Copia la imagen JPG/JPEG o PNG del cartel a `posters/`; copia el PDF correspondiente allí si se proporcionó. No conviertas, inventes ni sustituyas los archivos sin autorización.
3. Añade o actualiza el objeto de sesión en `data/sessions.json`:
   - `id`: identificador único, recomendado `AAAA-MM`.
   - `title`: mes y año, por ejemplo `Noviembre 2026`.
   - `date`: primer día del mes en `AAAA-MM-DD`.
   - `poster`: ruta relativa a la imagen, por ejemplo `posters/2026-11-noviembre.png`. El prefijo `AAAA-MM` debe coincidir con el año y mes de `date`.
   - `pdf`: ruta relativa al PDF, por ejemplo `posters/2026-11-noviembre.pdf`; omite la propiedad si no hay PDF. Su nombre base debe coincidir con el de `poster`.
   - Conserva `selected`, `candidates` y cualquier otro campo requerido por el formato existente. No inventes títulos ni enlaces de Letterboxd.
4. Mantén el JSON válido y respeta el orden y estilo de las entradas existentes.
5. Comprueba que las extensiones y rutas son correctas, que cada ruta apunta a un archivo presente, que imagen y PDF comparten nombre base y que el JSON se puede analizar. Ejecuta `node --check app.js` si cambiaste código.
6. Resume qué archivos y datos se añadieron o cambiaron. No afirmes que están publicados hasta que los cambios se hayan integrado en `axpm-cine`; GitHub Pages los servirá desde esa rama.

## Formato de descarga en la web

El sitio muestra un botón para descargar la imagen y, cuando existe `pdf`, otro para descargar el PDF. No añadas URLs externas para los archivos ni uses formatos distintos de JPG/JPEG, PNG y PDF.

## Añadir un zine

Para un zine de una sola hoja con cuatro columnas y dos filas, consulta la sección «Añadir un zine» del README y usa `scripts/procesar_zine.py`. El nombre del PDF debe incluir la fecha `AAAA-MM-DD`; el script genera ocho PNG, copia el PDF en `zines/AAAA-MM-DD/` y actualiza `data/zines.json` sin sobrescribir entradas existentes.

Comprueba visualmente el orden, la orientación y los bordes de las ocho páginas. Usa `--margin none` si la hoja no tiene márgenes blancos o si el recorte automático elimina contenido. Verifica el lector y sus descargas antes de integrar en `axpm-cine`.

---
name: gestionar-archivos-cine
description: Añade, actualiza o retira sesiones, carteles y archivos descargables del archivo cine.
---

# Gestionar archivos de cine

Usa esta skill cuando se pidan añadir, actualizar o retirar una sesión, película, cartel o archivo descargable en este repositorio.

## Cómo funciona el sitio

- El sitio es estático y se publica con GitHub Pages. No tiene un servidor que pueda recibir subidas desde un formulario de administración.
- La rama final de publicación es `axpm-cine`. Todo cambio de código, datos o carteles debe integrarse en `axpm-cine`; una rama de trabajo auxiliar no significa que esté publicado.
- Los datos de las sesiones se mantienen en el array de `data/sessions.json`. Los archivos de cada evento se agrupan en `posters/AAAA/MM-evento/`.
- El cartel original es obligatorio y debe ser JPG/JPEG o PNG. El PDF es opcional. Usa la misma base `AAAA-MM-evento` para los originales, por ejemplo `posters/2026/11-noviembre/2026-11-noviembre.png` y `posters/2026/11-noviembre/2026-11-noviembre.pdf`. Para un evento especial, usa el mes de la sesión y el nombre del evento, por ejemplo `posters/2026/12-navidad/2026-12-navidad.png`.
- La vista previa WebP se genera junto a los originales con el sufijo `-preview.webp`. No la edites manualmente ni añadas una propiedad para ella al JSON: la ruta se deriva de `poster`.
- Los archivos se publican al confirmar los cambios en GitHub. No crees un panel, credenciales, tokens ni un backend para subirlos.

## Añadir o actualizar una sesión

1. Revisa `data/sessions.json` y la carpeta del año correspondiente para evitar duplicar o sobrescribir una sesión o archivo existente. Conserva los cambios ajenos.
2. Usa los archivos proporcionados por el usuario. Crea `posters/AAAA/MM-evento/` y guarda allí el cartel JPG/JPEG o PNG original y el PDF opcional. No conviertas, inventes ni sustituyas los originales sin autorización.
3. Añade o actualiza el objeto de sesión en `data/sessions.json`:
   - `id`: identificador único.
   - `title`: nombre del mes/evento y año, por ejemplo `Noviembre 2026`.
   - `date`: fecha del evento en `AAAA-MM-DD`.
   - `poster`: ruta relativa al original, por ejemplo `posters/2026/11-noviembre/2026-11-noviembre.png`. El año/mes debe coincidir con `date`; carpeta y archivo deben compartir la base del evento.
   - `pdf`: ruta relativa al PDF dentro de la misma carpeta y con la misma base de nombre que `poster`; omite la propiedad si no hay PDF.
   - Conserva `selected`, `candidates` y cualquier otro campo requerido por el formato existente. La película elegida debe aparecer también en `candidates`. No inventes títulos ni enlaces de Letterboxd.
4. Para una sesión nueva o un original actualizado, ejecuta `npm run optimize:posters`. Esto genera una vista previa WebP de hasta 640 × 860 px; no modifica el original ni el PDF.
5. Ejecuta `npm run check` y `node --check app.js` si cambiaste código. El validador comprueba IDs, fechas, enlaces, rutas y que existan todos los archivos referenciados.
6. Resume qué archivos y datos se añadieron o cambiaron. No afirmes que están publicados hasta que los cambios se hayan integrado en `axpm-cine`; GitHub Pages los servirá desde esa rama.

## Actualizar o retirar contenido

- Para editar una candidata, actualiza su entrada en `candidates`. La película elegida debe permanecer en esa lista.
- Para cambiar la película elegida, actualiza `selected` y la entrada correspondiente en `candidates`.
- Para quitar una candidata, elimina su entrada del array. No borres la sesión ni los archivos del evento.
- Para retirar una sesión, elimina su objeto de `data/sessions.json` y sus archivos de la carpeta de ese evento; no retires archivos de otros eventos.
- Tras cambiar el original, regenera la vista previa. Después de cada edición de datos o archivos, ejecuta `npm run check`.

## Archivos en la web

El archivo y la tarjeta del próximo evento usan la vista previa optimizada. Al expandir un cartel se carga el original; el reverso permite descargar el original y, cuando existe `pdf`, el PDF. No añadas URLs externas para estos archivos ni uses formatos distintos de JPG/JPEG, PNG y PDF como originales.

## Añadir un zine

Usa la skill específica `.github/skills/gestionar-zines/SKILL.md`, que cubre la confirmación del orden, la detección de márgenes y la revisión del resultado.

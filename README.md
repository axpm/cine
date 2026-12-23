# cine.

Archivo de carteles y películas del club de cine **cine.**. Es una web estática: no necesita servidor de aplicaciones ni dependencias. Cada sesión se guarda en `data/sessions.json`; su imagen JPG o PNG y su PDF opcional se suben a `posters/`.

## Añadir una sesión

1. Sube a `posters/` la imagen JPG o PNG del cartel y, si la tienes, su versión PDF. Nombra ambos con `AAAA-MM-mes` y usa el mismo nombre base, por ejemplo `2026-11-noviembre.png` y `2026-11-noviembre.pdf`. Para eventos especiales, usa el mes y el nombre del evento, como `2026-12-navidad.png` y `2026-12-navidad.pdf`.
2. Añade una entrada al array de `data/sessions.json`:

```json
{
  "id": "2026-11",
  "title": "Noviembre 2026",
  "date": "2026-11-01",
  "location": "Por confirmar",
  "poster": "posters/2026-11-noviembre.png",
  "pdf": "posters/2026-11-noviembre.pdf",
  "posterIsMockup": false,
  "selected": {
    "title": "Una película elegida",
    "letterboxd": "https://letterboxd.com/film/una-pelicula-elegida/"
  },
  "candidates": [
    {
      "title": "Una película elegida",
      "letterboxd": "https://letterboxd.com/film/una-pelicula-elegida/"
    },
    {
      "title": "Otra candidata",
      "letterboxd": "https://letterboxd.com/film/otra-candidata/"
    }
  ]
}
```

3. Guarda los archivos y el JSON en el repositorio. El campo `poster` es obligatorio y debe apuntar a un JPG o PNG; `pdf` es opcional y, si se incluye, debe apuntar a un PDF en `posters/` con el mismo nombre base que la imagen. El prefijo `AAAA-MM` debe coincidir con la fecha de la sesión. `location` es opcional y permite indicar el lugar del próximo evento. Al girar el cartel, cada archivo disponible tendrá su propio botón de descarga.

Para ampliar un cartel, haz clic en él (o enfócalo y pulsa Intro o Espacio). Arrastra la tarjeta para inclinarla y girarla; al soltarla se ajusta a la cara frontal o al reverso. También puedes usar el botón de giro. El reverso incluye la película elegida, las candidatas y las descargas disponibles. Pulsa fuera de la tarjeta o usa Escape para cerrarla. Para publicar los archivos, súbelos al repositorio con GitHub o Git y confirma los cambios. GitHub Pages no ofrece almacenamiento ni subida de archivos en tiempo real; un panel de administración requeriría un servicio adicional con autenticación.

La portada y los carteles incluyen animaciones suaves y elementos decorativos que responden al desplazamiento. Se desactivan cuando el dispositivo tiene activada la opción de movimiento reducido.

El brillo de la cara frontal se controla con `--poster-shine-opacity` en `styles.css`: ponlo a `0` para desactivarlo.

Usa el mes y el año o el nombre del evento como `title`, y la fecha de la sesión en `date`. Por ejemplo, un especial de Navidad puede usar `title: "Navidad 2026"` y `date: "2026-12-25"`. Las sesiones aparecen en orden cronológico; solo la más reciente lleva la etiqueta «Última sesión». Al girar un cartel se puede descargar la imagen o el PDF, ver la elegida y consultar las candidatas.

La película elegida debe aparecer también en `candidates`. Las fechas usan el formato `AAAA-MM-DD` y los enlaces deben ser direcciones HTTPS de Letterboxd. Para que el archivo JSON siga siendo válido, separa cada entrada con una coma, pero no pongas una coma después de la última.

Si todavía no tienes el cartel definitivo, puedes marcar `posterIsMockup` como `true` y añadir una nota opcional en `posterNote`. La nota se muestra en el reverso del cartel y el botón descarga una copia con el nombre de la sesión.

## Skill para añadir sesiones

La skill `gestionar-archivos-cine` está en `.github/skills/gestionar-archivos-cine/SKILL.md`. Indica el formato de los archivos, cómo añadir una sesión y cómo comprobar los cambios.

## Añadir un zine

Cada zine parte de una sola hoja en PDF, PNG o JPEG, dividida en cuatro columnas y dos filas. Por defecto, arriba están las páginas 7, 6, 5 y 4 giradas 180°; abajo, las páginas 8, 1, 2 y 3. La primera es la portada y la octava, la contraportada.

Instala las herramientas de procesamiento con `python -m pip install pymupdf pillow` y ejecuta:

```sh
python scripts/procesar_zine.py zine-2026-12-13.pdf --title "Diciembre 2026" --margin none
```

El nombre del archivo debe contener la fecha `AAAA-MM-DD`; si no la incluye, indica `--date AAAA-MM-DD`. Si la hoja tiene otro orden, añade `--order "1,2,3,4,5,6,7,8"` sustituyendo los números por el orden real: primero la fila superior, de izquierda a derecha, y después la inferior. Deben aparecer las ocho páginas una sola vez. La fila superior sigue girándose 180°; si tu hoja tiene otra orientación, tendrás que prepararla antes de procesarla.

El script genera las ocho imágenes y una copia del archivo original en `zines/AAAA-MM-DD/`, y guarda el orden en `data/zines.json` para mostrar correctamente la hoja desplegada. Por defecto recorta los bordes blancos de la hoja; usa `--margin none` cuando no tenga márgenes o para conservarlos. Revisa las ocho imágenes antes de publicar, especialmente si el fondo es blanco o casi blanco. El script no sobrescribe zines existentes.

En la web, pulsa la hoja desplegada para plegarla y abrir la revista. Pasa las páginas con los botones, las flechas del teclado, un toque o arrastrándolas. Al pulsar fuera o usar Escape, la hoja vuelve a desplegarse en el archivo. Debajo de la revista se descarga el archivo original, en PDF o imagen. Si el índice está vacío, la sección se oculta. Como el resto del sitio, el zine solo se publica al integrar los cambios en `axpm-cine`.

La skill `.github/skills/gestionar-zines/SKILL.md` guía la preparación de zines nuevos, incluida la confirmación del orden y la comprobación de márgenes.

## Probar en local

Abre una terminal en la raíz del repositorio y ejecuta:

```sh
python3 -m http.server 8000
```

Después visita `http://localhost:8000`. La web se puede publicar como sitio estático con GitHub Pages.

Para comprobar los gestos y las descargas del lector, abre `http://localhost:8000/tests/zines.html` mientras el servidor está activo.

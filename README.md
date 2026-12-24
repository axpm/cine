# cine.

Archivo de carteles, zines y películas del club de cine **cine.**. Es una web estática para GitHub Pages; no necesita servidor de aplicaciones. Los datos de las sesiones viven en `data/sessions.json`, los de zines en `data/zines.json`; los archivos de cada evento siguen la misma organización `año/mes-evento/` bajo `posters/` y `zines/`.

## Preparar el proyecto

Se necesita Node.js 20 o posterior. Instala las herramientas una vez:

```sh
npm ci
```

## Añadir o actualizar una sesión

1. Revisa `data/sessions.json` y `posters/AAAA/` para evitar duplicar la sesión o sobrescribir archivos.
2. Crea una carpeta para el evento, por ejemplo `posters/2026/12-navidad/`. Conserva el cartel original JPG/JPEG o PNG y el PDF opcional con la base `AAAA-MM-evento`, por ejemplo `2026-12-navidad.png` y `2026-12-navidad.pdf`.
3. Añade o actualiza la sesión en `data/sessions.json`. Los campos `poster` y `pdf` apuntan a los originales; no se registra la vista previa porque su ruta se deriva del nombre del cartel.
4. Genera las vistas previas WebP y valida los datos y archivos:

```sh
npm run optimize:posters
npm run check
```

La optimización solo crea o reemplaza `AAAA-MM-evento-preview.webp`. No modifica el cartel original ni el PDF. No edites manualmente las vistas previas: vuelve a generarlas desde el original después de cambiarlo.

Ejemplo de una sesión:

```json
{
  "id": "navidad-2026",
  "title": "Navidad 2026",
  "date": "2026-12-25",
  "location": "Sala Charlie",
  "poster": "posters/2026/12-navidad/2026-12-navidad.png",
  "pdf": "posters/2026/12-navidad/2026-12-navidad.pdf",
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

Cada `id` debe ser único. La fecha debe ser válida y el año/mes de la ruta del cartel debe coincidir con `date`. El cartel original, su vista previa y el PDF (si existe) deben estar juntos; la película elegida también debe aparecer entre las candidatas. `location` es opcional. No inventes títulos ni enlaces de Letterboxd. Si el cartel es una maqueta, puedes marcar `posterIsMockup` como `true` y añadir `posterNote`.

## Editar y retirar contenido

- Para cambiar una película candidata, edita solo ese objeto en `candidates`. La elegida debe seguir incluida ahí.
- Para cambiar la película elegida, actualiza `selected` y su entrada en `candidates`; no dejes dos enlaces de Letterboxd para la misma película.
- Para corregir los datos de un evento, actualiza el objeto existente en lugar de duplicarlo.
- Para retirar una candidata, quita su objeto de `candidates`. Para retirar una sesión completa, elimina su objeto del JSON y los archivos de esa carpeta de evento (original, PDF y vista previa). No borres el archivo de otro evento ni elimines el original mientras el JSON siga apuntando a él.
- Después de cada cambio, ejecuta `npm run check`. Si cambiaste el original del cartel, ejecuta primero `npm run optimize:posters`.

El validador comprueba el JSON, los IDs duplicados, las fechas y enlaces, los nombres de archivo y la presencia de originales, vistas previas y PDF. Las vistas previas se limitan a 640 × 860 px, se guardan en WebP y se usan en el archivo y en la tarjeta del próximo evento. Al expandir un cartel se carga el original; el reverso ofrece la descarga del original y, si existe, del PDF. La portada y los carteles tienen animaciones suaves, desactivadas cuando el dispositivo prefiere reducir el movimiento. El brillo se controla con `--poster-shine-opacity` en `styles.css`.

Para ampliar un cartel, haz clic en él o enfócalo y pulsa Intro o Espacio. Arrastra la tarjeta para inclinarla y girarla; al soltarla se ajusta a la cara frontal o al reverso. También puedes usar el botón de giro. Pulsa fuera de la tarjeta o usa Escape para cerrarla.

La skill `gestionar-archivos-cine` está en `.github/skills/gestionar-archivos-cine/SKILL.md`.

## Añadir un zine

Cada zine parte de una sola hoja en PDF, PNG o JPEG, dividida en cuatro columnas y dos filas. Por defecto, arriba están las páginas 7, 6, 5 y 4 giradas 180°; abajo, las páginas 8, 1, 2 y 3. La primera es la portada y la octava, la contraportada.

Instala las herramientas de procesamiento con `python -m pip install pymupdf pillow` y ejecuta:

```sh
python scripts/procesar_zine.py zine-2026-12-13.pdf --title "Diciembre 2026" --margin none
```

El nombre del archivo debe contener la fecha `AAAA-MM-DD`; si no la incluye, indica `--date AAAA-MM-DD`. Si la hoja tiene otro orden, añade `--order "1,2,3,4,5,6,7,8"` sustituyendo los números por el orden real: primero la fila superior, de izquierda a derecha, y después la inferior. Deben aparecer las ocho páginas una sola vez. La fila superior sigue girándose 180°; si tu hoja tiene otra orientación, tendrás que prepararla antes de procesarla.

El script genera las ocho imágenes y una copia del archivo original en `zines/AAAA/MM-evento/`, usando el año y mes de `--date` o del nombre del archivo, y un nombre de carpeta derivado del título. Por ejemplo, `Diciembre 2026` y la fecha `2026-12-13` producen `zines/2026/12-diciembre/`. Guarda las rutas y el orden en `data/zines.json` para mostrar correctamente la hoja desplegada. Por defecto recorta los bordes blancos de la hoja; usa `--margin none` cuando no tenga márgenes o para conservarlos. Revisa las ocho imágenes antes de publicar, especialmente si el fondo es blanco o casi blanco. El script no sobrescribe zines existentes.

En la web, pulsa la hoja desplegada para plegarla y abrir la revista. Pasa las páginas con los botones, las flechas del teclado, un toque o arrastrándolas. Al pulsar fuera o usar Escape, la hoja vuelve a desplegarse en el archivo. Debajo de la revista se descarga el archivo original, en PDF o imagen. Si el índice está vacío, la sección se oculta. La skill `.github/skills/gestionar-zines/SKILL.md` guía la preparación de zines nuevos, incluida la confirmación del orden y la comprobación de márgenes.

## Probar en local y publicar

Abre una terminal en la raíz del repositorio y ejecuta:

```sh
python3 -m http.server 8000
```

Después visita `http://localhost:8000`. Para comprobar los gestos y las descargas del lector de zines, abre `http://localhost:8000/tests/zines.html` mientras el servidor está activo. Publica los datos, el código y todos los archivos referenciados junto con el sitio. GitHub Pages los sirve después de integrar los cambios en `axpm-cine`; no hay subida en tiempo real ni panel de administración.

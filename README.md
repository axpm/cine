# cine.

Archivo de carteles y películas del club de cine **cine.**. Es una web estática: no necesita servidor de aplicaciones ni dependencias. Cada sesión se guarda en `data/sessions.json` y su cartel se sube a `posters/`.

## Añadir una sesión

1. Copia el cartel a `posters/`, en JPG, PNG o WebP y con un nombre sencillo, por ejemplo `sesion-01.jpg`.
2. Añade una entrada al array de `data/sessions.json`:

```json
{
  "id": "2026-11",
  "title": "Noviembre 2026",
  "date": "2026-11-01",
  "poster": "posters/sesion-01.jpg",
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

3. Guarda el JSON y sube ambos archivos al repositorio. Usa el mes y el año o el nombre del evento como `title`, y la fecha de la sesión en `date`. Por ejemplo, un especial de Navidad puede usar `title: "Navidad 2026"` y `date: "2026-12-25"`. Las sesiones aparecen en orden cronológico; solo la más reciente lleva la etiqueta «Última sesión». Al abrir una tarjeta se puede descargar el cartel, ver la elegida y consultar las candidatas.

La película elegida debe aparecer también en `candidates`. Las fechas usan el formato `AAAA-MM-DD` y los enlaces deben ser direcciones HTTPS de Letterboxd. Para que el archivo JSON siga siendo válido, separa cada entrada con una coma, pero no pongas una coma después de la última.

Si todavía no tienes el cartel definitivo, puedes marcar `posterIsMockup` como `true` y añadir una nota opcional en `posterNote`. La nota se muestra al abrir la sesión y el botón descarga una copia con el nombre de la sesión.

## Probar en local

Abre una terminal en la raíz del repositorio y ejecuta:

```sh
python3 -m http.server 8000
```

Después visita `http://localhost:8000`. La web se puede publicar como sitio estático con GitHub Pages.

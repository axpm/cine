---
name: gestionar-zines
description: Prepara y añade zines de una hoja al archivo cine., preguntando el orden de las páginas y comprobando los márgenes y las descargas.
---

# Gestionar zines de cine.

Usa esta skill cuando se pida añadir o actualizar un zine o fanzine en el sitio estático. La rama de publicación es `axpm-cine`: no digas que un cambio está publicado hasta integrarlo allí.

## Antes de procesar

1. Utiliza el archivo PDF, PNG o JPEG aportado por el usuario. Necesitas una hoja dividida en cuatro columnas y dos filas, una fecha `AAAA-MM-DD` y un título. Pide lo que falte; no inventes contenido ni sustituyas el archivo.
2. **Pregunta el orden de las ocho páginas**, salvo que el usuario ya lo haya indicado inequívocamente. Pide los números de izquierda a derecha, primero la fila superior y después la inferior; cada número del 1 al 8 debe aparecer una sola vez. La página 1 será la portada y la 8 la contraportada. El orden predeterminado del script es `7,6,5,4,8,1,2,3`, pero no lo supongas para un zine nuevo.
3. Si es un PDF, comprueba que tiene una sola página; revisa visualmente la hoja en cualquier formato. El procesador gira 180° las cuatro celdas superiores y deja derechas las inferiores. Si alguna celda necesita otra orientación, consulta al usuario y no presentes una salida incorrecta como terminada.
4. Detecta si la hoja tiene un margen blanco exterior revisando sus cuatro bordes. El modo `auto` recorta el contorno global de píxeles por debajo de `WHITE_THRESHOLD`; no distingue de forma fiable un margen de una zona blanca deliberada. Usa `--margin none` si el diseño llega al borde, y `--margin auto` solo cuando el recorte sea seguro. Si hay duda, muestra la hoja y pregunta antes de recortar.
5. Revisa `data/zines.json` y `zines/AAAA/MM-evento/` para evitar duplicados. La carpeta usa el año y mes de la fecha y un slug derivado del título, igual que `posters/AAAA/MM-evento/`. El script no sobrescribe un zine existente: no borres ni sustituyas archivos ajenos para forzar su ejecución.

## Procesar y comprobar

1. Comprueba que están disponibles PyMuPDF y Pillow; si faltan, instálalos con `python -m pip install pymupdf pillow`. El nombre del archivo debe contener la fecha de la sesión o indicarse con `--date AAAA-MM-DD`.
2. Ejecuta el procesador con el título, el orden confirmado y la decisión sobre el margen, por ejemplo:

   ```sh
   python scripts/procesar_zine.py zine-2026-12-13.pdf --title "Diciembre 2026" --order "7,6,5,4,8,1,2,3" --margin none
   ```

3. Revisa visualmente las ocho PNG en `zines/AAAA/MM-evento/`: orden de lectura, portada y contraportada, orientación, bordes y contenido completo. El original y todas sus páginas quedan juntos en esa carpeta. Compara los límites con la hoja original; si el recorte falla, no lo publiques como correcto.
4. Comprueba que `data/zines.json` es válido, que `layout` refleja el orden confirmado y que el archivo original y las ocho rutas de páginas existen. Comprueba en la web la hoja desplegada, el plegado, la revista, el cierre y la descarga del zine, también en móvil cuando sea posible.
5. Si cambiaste JavaScript, ejecuta `node --check zines.js`; si cambiaste el procesador, ejecuta `python -m unittest discover -s tests -v`. Comunica cualquier revisión que no hayas podido realizar.

La sección «Añadir un zine» del README documenta los argumentos del procesador y el lector. Usa solo archivos facilitados o generados a partir de ellos; el sitio no dispone de un servidor de subidas.

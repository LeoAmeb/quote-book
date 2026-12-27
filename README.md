# Citas para historias

Convierte la cita de un libro en una imagen vertical (1080 × 1920) para compartirla como historia.

- Tres estilos: portada, subrayado y solo texto.
- Escáner de citas: lee el texto de una foto de la página en tu propio dispositivo, sin enviarla.
- Búsqueda de portadas en [Open Library](https://openlibrary.org), o una foto tuya.
- Foto de fondo con encuadre y oscurecido.
- El borrador y las fotos se guardan solo en tu navegador.

## Archivos

```
index.html              la página
manifest.webmanifest    nombre e ícono al añadirla a la pantalla de inicio
css/styles.css          los estilos
assets/icons/           los íconos
scripts/version.mjs     marca la versión de los archivos
js/main.js              el arranque y el formulario
js/card.js              el dibujo de la imagen y sus tres estilos
js/sheets.js            los modales de Cita, Libro y Diseño
js/covers.js            la búsqueda de portadas en Open Library
js/share.js             la vista previa, compartir y guardar
js/motion.js            las animaciones
js/scan.js              el escáner: la foto y la parte que eliges
js/ocr.js               la lectura del texto de la foto
js/state.js             lo que escribes y eliges, y cómo se recuerda
js/colors.js            los colores
js/images.js            la lectura de fotos
vendor/tesseract/       Tesseract.js 7.0.0 con datos en español (licencia Apache 2.0)
```

## Antes de subir un cambio

Si cambias algo en `css/` o `js/`, ejecuta `node scripts/version.mjs`. Actualiza la versión en `index.html` para que el navegador no mezcle archivos viejos y nuevos.

## Usarla en tu computadora

No hay nada que instalar ni compilar. Desde esta carpeta:

```
python3 -m http.server 8000
```

Abre http://localhost:8000.

## Ponerla en línea con GitHub Pages

1. En **Settings > Pages**, elige **Deploy from a branch**, la rama `main` y la carpeta `/ (root)`.
2. Abre la dirección que te da GitHub en Safari y elige **Compartir > Agregar a inicio**.

El botón de compartir necesita HTTPS, que GitHub Pages ya incluye. Una página web no puede abrir directamente el editor de historias de Instagram: abre el menú de compartir y ahí eliges la app.
